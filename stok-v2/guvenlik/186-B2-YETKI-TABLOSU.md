# B2 — Alış / Satış (iade) fişi yetki tablosu ve sunucu önerisi 186

7 Aralık 2026 (ikinci tur aynı gün). **İnceleme belgesi; kurulmadı.** Canlı Supabase'e, main'e, yayına dokunulmadı.

> **Son inceleme özeti: §10** (güncel sha, yetki etkisi, geri dönüş). Yalnız stok yetkili hesabın Alış siparişinden mal kabulü kullanıcı kararıyla
> kabul edildi ve ekrandan doğrulandı (§10.2).
> **8 Aralık, üçüncü tur (§9) — muafiyet daraltıldı:** Alış fişi yalnız geçerli **Alış** siparişinde, Satış fişi yalnız geçerli **Satış**
> siparişinde muaf. Tip uyumsuz bağ muafiyet getirmez; karar normal fiş türü yetkisine düşer (reddedilmez — bütünüyle ret B2-b'dir, bu pakette yok).
> `uygula` ve `salt-okur` SQL değişti (§7 yeni sha); `geri-al` aynı. §8.6'daki açık bulgu bu kuralla kapandı; dört eşleşme ve meşru akışlar yeniden sınandı.
> **8 Aralık, ikinci tur (§8) — güncel main üzerine taşındı ve 1.744.293 + 196 ile yerelde yeniden sınandı.**
> Retlerde fiş / stok / cari değişikliği 0; meşru sevk, üretim teslimi (işçilikli), teslim geri alma ve 196 İşi Ver iptali çalışıyor.
> Kurulum, birleştirme, yayın yapılmadı.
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
   - **siparişin tipi = fişin türü** (Alış fişi ↔ Alış siparişi, Satış fişi ↔ Satış siparişi; üçüncü tur, §9);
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

| Dosya | sha256 (8 Aralık, üçüncü tur — güncel) | önceki (7 Aralık, ikinci tur; §8 bununla sınandı) |
|---|---|---|
| `186-b2-fis-tur-yetkisi-uygula.sql` | `006bc36fdef6170bdbe0749aba433cea4737360fd88bcfd5cc4b1c7f09fe0cb5` | `946558fca8cf807b0a536935732874044986cf882f19d07f3e3dc96af081bc7d` |
| `186-b2-fis-tur-yetkisi-geri-al.sql` | `e712f49860fd036a6653bcebcb64a41338295d80d439f7f6bff397dacb8050c6` | aynı |
| `186-b2-fis-tur-yetkisi-salt-okur.sql` | `51ff2bb3b1bef4b93cc2bac46fb6de56b3b7f01c662fecef7a4fb6f2cd0c9f37` | `3e3a82c0634a3ac88d80f70e4dceeaf81765f805646442f47300134a27217b33` |

185 canlı geçiş sırasından bağımsızdır; istemci sürümü gerektirmez. Ben canlıda SQL çalıştırmıyorum.

## 8. Güncel main (1.744.293 + 196) üzerinde yeniden sınama — 8 Aralık

**Taşıma.** #406'nın iki commit'i güncel `main` (2d9db9f, istemci 1.744.293) üzerine çakışmasız aktarıldı. SQL dosyaları değişmedi.

**Yerel kopya** (canlıya hizalı; I3 canlı kabulünden önce kullanılan 198e kurulumu): şablon `pk247c180` + `test/inceleme/zincir-fikstur.sql`
(SAT-9001 10 + 6 çift × 100 TRY, ZC Usta, Üretim işçiliği 5 ₺/çift) + `196-is-verme-iptal-uygula.sql` + kapı `min_istemci_surum = 1.744.293`;
istemci `test/test.html` main'in kaynağından (1.744.293). Aynı şablondan iki kopya: 186 yok / 186 kurulu. Canlı değil; canlı gövde okunmadı.

### 8.1 Sonuçlar (geçerli koşular)

| Sınama | Ne | Sonuç | Dosya |
|---|---|---|---|
| `claude-b2-yetki-sunucu.js` (`B2_SURUM=1.744.293`) | §6'daki tüm sunucu denemeleri + **sipariş tipi × fiş türü** (§8.6) | **175 / 0** | `claude-b2-293-196-sunucu-sonuc.txt` |
| `claude-b2-yetki-ekran.js` `B2_CANLI=1 ONERI=0` | 186 yok — ekran adımları (§8.2–8.4) | **60 / 0** | `claude-b2-293-196-ekran-once-sonuc.txt` |
| `claude-b2-yetki-ekran.js` `B2_CANLI=1 ONERI=1` | 186 kurulu — aynı adımlar | **70 / 0** | `claude-b2-293-196-ekran-sonra-sonuc.txt` |
| `claude-b2-dogrudan-iptal.js` | Düğmesiz doğrudan `fis_iptal_toplu` (§8.5) | **12 / 0** | `claude-b2-293-196-dogrudan-iptal-sonuc.txt` |
| 186 salt okur | 186 kurulu ekran kopyasında | §6 ile aynı sınıflama | `claude-b2-293-196-salt-okur-sonra-sonuc.txt` |
| 186 uygula ×2 / geri al ×2 / uygula | Aynı şablonun kopyasında | hatasız, yinelenebilir (tetik 1 → 0 → 1) | — |

**Geçersiz koşular — ayrı tutuldu, sonuç sayılmaz** (`GECERSIZ-claude-b2-293-196-*.txt`, her birinin başında nedeni): iki ölçüm aracı
hatası (geri alma düğmesi yanlış atamada / silme yetkisi olmayan hesapta arandı) ve ölçüt eklemek için yarıda durdurulan iki koşu.
Ürün davranışından kaynaklanan bir hata yok; beklentiler değiştirilmedi.

### 8.2 B2 öncesi / sonrası yetki farkları (ekran, aynı adımlar, aynı kopya)

| Hesap (kaydetme modülleri) | İşlem | 186 yok | 186 kurulu |
|---|---|---|---|
| Satis (sipariş / üretim / stok) | Müşteri kartından bağımsız Alış (iade) | KABUL | **RET** |
| Uretim (üretim / stok / sipariş) | Müşteri kartından bağımsız Alış (iade) | KABUL | **RET** |
| Muhasebe (cari / muhasebe / fişler / sipariş) | Müşteri kartından bağımsız Alış (iade) | KABUL | KABUL |
| Stokcu (stok) | Müşteri kartından bağımsız Satış | KABUL | **RET** |
| YalnizUretim (üretim / stok) | Müşteri kartından bağımsız Satış | KABUL | **RET** |
| YalnizUretim (üretim / stok) | Müşteri kartından bağımsız Alış (iade) | KABUL | **RET** |
| Satis (sipariş) | Müşteri kartından bağımsız Satış | KABUL | KABUL |

Sunucu düzeyi (beş profil × ürünsüz Alış / Satış / kasa ayaklı Tahsilat, sipariş bağı denemeleri) §6 ile aynı kararları verdi.

### 8.3 Retlerde fiş, stok ve cari değişikliği

186 kurulu koşuda reddedilen **beş** ekran işleminin her birinde, işlemden önce ve sonra veritabanından ölçüldü:
yeni fiş **yok**; müşteri bakiyesi farkı **0**; tüm veritabanında stok satırı sayısı / stok miktar toplamı / cari satırı sayısı farkı **[0, 0, 0]**;
bütünlük (fişsiz stok / cari / kasa, çift istek / stok / cari / kasa, eksi stok) **hepsi 0**. Ret iletisi gerekeni söylüyor ("yetkiniz yok:
siparişe bağlı olmayan Alış / Satış fişi cari bakiyesi yazar (gereken: …)"). Sunucu düzeyinde ret kodu 42501 (hata kodu ölçüldü).

### 8.4 Meşru akışlar (iki koşuda da aynı sonuç; hiçbirinde B2 ret iletisi yok)

| Adım (hesap) | Ölçülen etki (186 yok = 186 kurulu) |
|---|---|
| İşi Ver 6 (Uretim) | atama +1, fiş yok |
| **196 İşi Ver iptali** — teslimsiz 6 çift (YalnizUretim) | atama −1, fiş / işçilik / müşteri 0; "sunucuda tek işlemde yapıldı" |
| İşi Ver 6 yeniden (YalnizUretim) | atama +1 |
| **Üretim teslimi 4, işçilik 5 ₺/çift** (Uretim) | ÜRT fişi, işçilik 20 ₺ (personel carisi), müşteri 0 |
| **Teslim geri alma** (Muhasebe, fiş silme yetkili) | ÜRT fişi iptal (+1), işçilik 20 ₺ geri, müşteri 0 |
| **Üretim teslimi 2, dar yetki** (YalnizUretim) | ÜRT fişi, işçilik 10 ₺, müşteri 0 |
| **Sevk 1, siparişe bağlı** (Satis; YalnizUretim) | her biri Satış fişi, müşteri +100, stok −1 |
| Tahsilat 50, kasa ayaklı (Muhasebe) | Tahsilat fişi, müşteri −50 |
| Tahsilat 50 (Satis — muhasebe / fişler / cari yok) | iki koşuda da `kas_yaz` reddi (B2 dışı, değişmedi) |

### 8.5 Teslim geri alma — düğme ve doğrudan sunucu çağrısı (B2 dışı, mevcut kural)

Teslim geri alma, üretim fişlerinin iptalidir (`fis_iptal_toplu`). Düğme fiş silme yetkisi olmayana çizilmez (`310-uretimkarti`, `094
fisIptalYetkisi`, v1.744.44). Düğmenin gizlenmesi tek başına koruma sayılmadı; ayrıca ölçüldü (`claude-b2-dogrudan-iptal.js`, iki kopyada):

- YalnizUretim (silme yok): kartta geri al düğmesi **0**. Gerçek JWT + `authenticated` rolüyle doğrudan `fis_iptal_toplu` → **42501**
  "Bu işlem için yetkiniz yok: fiş iptali (Geri Al) (gereken: … silme)", **çağrı aşamasında** (`stk_yetki`). Ret hata koduyla
  ölçüldü; ROLLBACK ile verinin değişmemesi ret sayılmadı. Fiş iptal değil.
- Pozitif denetim: aynı çağrı Muhasebe (fişler silme) ile **KABUL**. Ardından `set constraints all immediate` ile ertelenmiş denetimler
  çalıştırıldı ve geçti. İşlem içinde fiş `iptal = true` okundu, sonra ROLLBACK yapıldı. Yani çağrı çalışıyor; YalnizUretim reddi yetkiden.
- 186 yok / kurulu: aynı sonuç. 186 bu yolu etkilemiyor; ekranda Muhasebe'nin geri alması iki koşuda da çalıştı (§8.4).

### 8.6 (ikinci tur bulgusu — üçüncü turda KAPANDI, §9) Sipariş tipi uyumsuz bağ muafiyet alıyordu

> Bu alt bölüm ikinci tur SQL'inin (`946558fc…`) ölçümüdür ve tarihçe olarak bırakıldı. Kullanıcı kararıyla muafiyet daraltıldı; güncel
> SQL'de tip uyumsuz bağ muafiyet getirmez (§9).


186'nın bağ muafiyeti (§4, 2. adım) siparişin **tipine** bakmıyor: var / İptal değil / aynı cari / o siparişin kalemi yetiyor. Ölçüm
(sunucu, aynı carinin Alış siparişi ve Satış siparişi, `fis_kes` + ertelenmiş denetimler, ROLLBACK):

| Eşleşme | Satis | Uretim | Muhasebe | Stokcu | YalnizUretim |
|---|---|---|---|---|---|
| Alış ↔ Alış siparişi + kalem (mal kabul) | KABUL | KABUL | KABUL | KABUL | KABUL |
| Satış ↔ Satış siparişi + kalem (sevk) | KABUL | KABUL | KABUL | KABUL | KABUL |
| **Alış ↔ SATIŞ siparişi + kalem** (siparişten iade) | KABUL | KABUL | KABUL | **KABUL** | **KABUL** |
| **Satış ↔ ALIŞ siparişi + kalem** | KABUL | KABUL | KABUL | **KABUL** | **KABUL** |

(186 yok ve 186 kurulu kopyada tablo aynı.)

Ekranın "Siparişten seç" listesi yalnız fiş türüyle **aynı tipteki** açık siparişleri gösterir (`src/255-stokfisi.jsx` `s.tip === tip`).
Kaynak okumasına göre tip uyumsuz bağ ekrandan kurulamaz; bu koşuda ekrandan denenmedi. Sunucuya doğrudan gönderilen yükle kurulabiliyor.

Mevcut kuralla uyum değerlendirmesi:

- **Alış ↔ Alış siparişi / Satış ↔ Satış siparişi:** kural "cari kartından **bağımsız** alış / iade"yi sınırlıyor, sevk ve teslimin kendi
  cari yazmalarını korumayı istiyor. Siparişe bağlı mal kabul ve sevkin muaf olması kuralın lafzıyla **uyumlu**. Bilinmesi gereken:
  yalnız stok yetkili hesap, Alış siparişine bağlı mal kabulde tedarikçi carisine yazabiliyor. Kural bunu açıkça yasaklamıyor; kabul edilip
  edilmeyeceği kullanıcı kararıdır.
- **Alış ↔ Satış siparişi:** fiilen müşteriden iade. K1'e göre ("Alış / iade fişini, ilgili fiş türüne açık yetkisi olan kullanıcı oluştursun")
  muhasebe / fişler / cari ister. 186 bunu muaf sayıyor; **kuralla uyumsuz, açık.**
- **Satış ↔ Alış siparişi:** sevk muafiyetinin amacı dışında; K2'ye göre sipariş / muhasebe / fişler / cari ister. Yalnız stok / üretim
  yetkili hesapta **açık.**
- 186'sız bugünkü durumda bu yolların hepsi herkese açık. 186 bağımsız Alış / Satış açığını daraltıyor ama bu iki tip uyumsuz yolu
  **kapatmıyor**. Dar yetkili kullanıcılar açılmadan önce ele alınmalı.

Olası düzeltme (**uygulanmadı; karar gerekir**): muafiyete "siparişin tipi = fişin türü" koşulu eklenir. Tip uyumsuz bağ muafiyet getirmez
ve karar tür yetkisine düşer (§4, 3. adım). Bu, `186-…-uygula.sql` gövdesini değiştirir: yeni sha, sunucu + ekran sınamaları yeniden.

### 8.7 Bu turda yapılmayanlar / sınırlar

- Canlı kurulum, birleştirme, yayın yapılmadı. Canlıda SQL çalıştırılmadı.
- Depo › Sevkiyat'ta siparişe bağlanamayan koli → bağımsız Satış (§4 davranış değişikliği) bu turda ekrandan yeniden denenmedi.
- Yalnız stok yetkili hesabın Alış siparişine bağlı mal kabulü ekrandan denenmedi; yalnız sunucu düzeyinde ölçüldü (§8.6).
- Yerel kopya canlı verinin kopyası değil; canlıdaki kullanıcı / yetki dağılımını kurulumdan önce `186-…-salt-okur.sql` gösterir.


## 9. Üçüncü tur — muafiyet sipariş tipiyle daraltıldı (8 Aralık)

**Karar (kullanıcı, 8 Aralık):** "Alış fişi yalnız geçerli Alış siparişinde, Satış fişi yalnız geçerli Satış siparişinde muaf olsun. Uyumsuz bağ,
muafiyet sağlamasın; normal fiş yetkisi denetlensin. Bu, geçersiz bağları bütünüyle reddeden B2-b'den ayrı kalsın."

**Değişiklik.** `186-…-uygula.sql`: bağ denetimine `siparişin tipi is distinct from fişin türü` koşulu eklendi (§4, 2. adım). Tip uyumsuz bağ
geçersiz bağ sayılır. Reddedilmez, yalnız muafiyet getirmez; karar §4 3. adıma (K1 / K2 tür yetkisi) düşer. Ret iletisine neden eklenir:
"Sipariş bağı geçersiz: sipariş X bir Alış siparişi (Satış fişi yalnız Satış siparişinde muaf)." `186-…-salt-okur.sql`: bağ sınıflamasına
**"tip uyumsuz bağ (sipariş tipi ≠ fiş türü)"** eklendi; muaf sayılmaz, kullanıcının tür yetkisine göre "yetkisi yetiyor" ya da
"KURULUMDAN SONRA YAPAMAZ" işaretlenir. `186-…-geri-al.sql` değişmedi. B2-b (geçersiz bağı bütünüyle reddetmek) bu pakette **yok**.

**İstemci.** Kaynak okumasına göre ekran tip uyumsuz bağ kurmuyor: sipariş kartından fiş açılırken fiş türü siparişin tipinden gelir
(`src/100-app.jsx` `satisFisiAcSiparisten`), fiş ekranının "Siparişten seç" listesi `s.tip === tip` ile süzer (`src/255-stokfisi.jsx`).
Bu yüzden istemci değişikliği yok; tip uyumsuz bağ yalnız sunucuya doğrudan gönderilen yükle denendi.

### 9.1 Dört eşleşme (sunucu; gerçek JWT, `fis_kes` + ertelenmiş denetimler, ROLLBACK)

Aynı carinin Alış siparişi ve Satış siparişi, siparişin kalemiyle. Ret, hata kodu **42501** ve iletideki tip nedeniyle sayıldı.

| Eşleşme | Satis | Uretim | Muhasebe | Stokcu | YalnizUretim |
|---|---|---|---|---|---|
| Alış ↔ Alış siparişi + kalem (mal kabul) | KABUL | KABUL | KABUL | KABUL | KABUL |
| Satış ↔ Satış siparişi + kalem (sevk) | KABUL | KABUL | KABUL | KABUL | KABUL |
| **Alış ↔ Satış siparişi** + kalem | **RET** | **RET** | KABUL (K1 yetkisi) | **RET** | **RET** |
| **Satış ↔ Alış siparişi** + kalem | KABUL (K2: sipariş) | KABUL (K2: sipariş) | KABUL (K2 yetkisi) | **RET** | **RET** |

186 yok kopyada dört eşleşme herkese KABUL (önce durumu, §8.6 ile aynı). Uyumlu bağlar 186 kurulu kopyada da beş hesabın hepsinde KABUL;
yani mal kabul ve sevk muafiyeti korunuyor. Uyumsuz bağda kararı artık tür yetkisi veriyor. `claude-b2-yetki-sunucu.js` **201 / 0**
(`claude-b2-tip-sunucu-sonuc.txt`). Diğer bütün sunucu denemeleri (§6) aynı kararları verdi.

### 9.2 Etki sorgusu ile tetiğin tutarlılığı (`claude-b2-etki-tip.js`)

186'sız kopyada her sınıftan bir fiş gerçekten kesildi (kalıcı, yalnız o kopyada): Stokcu Alış ↔ Satış siparişi, Muhasebe Satış ↔ Alış
siparişi, Stokcu Alış ↔ Alış siparişi, Stokcu bağsız Satış. Güncel `salt-okur` şu sonuçları verdi:

| Fiş | Bağ sınıfı | Tahmin | 186 kurulunca aynı yük |
|---|---|---|---|
| Stokcu · Alış ↔ Satış siparişi | tip uyumsuz bağ | KURULUMDAN SONRA YAPAMAZ | RET 42501 |
| Muhasebe · Satış ↔ Alış siparişi | tip uyumsuz bağ | yetkisi yetiyor | KABUL |
| Stokcu · Alış ↔ Alış siparişi | geçerli bağ | muaf — etkilenmez | KABUL |
| Stokcu · bağsız Satış | bağsız | KURULUMDAN SONRA YAPAMAZ | RET 42501 |

Tahmin ile tetiğin kararı dört satırda da aynı. İki retin her birinde, işlemden önce ve sonra ölçüldü: fiş, stok satırı, stok toplamı,
cari satırı ve müşteri bakiyesi farkı **[0, 0, 0, 0, 0]**. Ret, sıfır farka göre değil 42501 koduna göre sayıldı. Sonuç **16 / 0**
(`claude-b2-tip-etki-sonuc.txt`).

### 9.3 Meşru işlemler — ekran, güncel SQL ile 186 kurulu (`claude-b2-tip-ekran-sonra-sonuc.txt`)

Aynı şablondan yeni kopya, 186'nın **güncel** gövdesi kuruldu (kopyadaki işlev gövdesinde tip koşulu okundu). §8 ekran adımları aynen
yeniden koşuldu: **70 / 0**. Denetim listesi ve sonuçlar ikinci turun 186 kurulu koşusuyla (`claude-b2-293-196-ekran-sonra-sonuc.txt`)
maskelendikten sonra satır satır **aynı**:

- Ekrandan kesilen beş bağımsız Alış / Satış reddi yine RET. Her birinde yeni fiş yok, müşteri bakiyesi farkı 0, stok satırı / stok toplamı /
  cari satırı farkı [0, 0, 0], bütünlük denetimleri 0.
- Meşru akışların hepsi aynı etkiyle çalıştı (§8.4): İşi Ver, **196 İşi Ver iptali**, **üretim teslimi** (işçilikli, Uretim ve YalnizUretim),
  **teslim geri alma** (Muhasebe), **siparişe bağlı sevk** (Satis, YalnizUretim), Muhasebe tahsilatı.
- YalnizUretim'de geri al düğmesi yok.

Ekranın önce koşusu yeniden yapılmadı: şablon ve istemci değişmedi, 186 yok kopyada SQL değişikliğinin etkisi olamaz
(`claude-b2-293-196-ekran-once-sonuc.txt`, 60 / 0 geçerli).

Doğrudan `fis_iptal_toplu` sınaması yeni 186'lı kopya ile yeniden koşuldu: **12 / 0** (`claude-b2-tip-dogrudan-iptal-sonuc.txt`).
YalnizUretim'in çağrısı 42501 ile reddedildi. Muhasebe'nin çağrısı kabul edildi ve ertelenmiş denetimlerden geçti; ardından ROLLBACK yapıldı.

### 9.4 Kurulum betikleri

Aynı şablonun kopyasında uygula ×2 / geri al ×2 / uygula: hepsi hatasız (tetik 1 → 1 → 0 → 0 → 1). Yinelenebilir.

### 9.5 Geçersiz koşu (ayrı tutuldu, sonuç sayılmaz)

`GECERSIZ-claude-b2-tip-sunucu-ileti-kesik.txt` (195 / 6). Ölçüm aracı ret iletisini 200 karaktere kesiyordu. Tip nedeni iletinin sonunda
olduğu için "tip nedeni iletide" denetimi altı retin altısında da yanlış olumsuz verdi. Retlerin kendisi (42501) o koşuda da doğruydu.
Kesme 400 karaktere çıkarıldı; beklenti değiştirilmedi. Yeniden koşu 201 / 0 verdi.

### 9.6 Bu turda yapılmayanlar

- Canlı kurulum, birleştirme, yayın yapılmadı. Canlıda SQL çalıştırılmadı.
- B2-b (geçersiz bağı bütünüyle reddetmek) yapılmadı. Geçersiz bağlı fiş (uydurma / iptal / başka carinin siparişi / tip uyumsuz), fiş türü
  yetkisi olan kullanıcıdan hâlâ kabul edilir; muafiyet almaz ama reddedilmez.
- Yalnız stok yetkili hesabın **Alış siparişine bağlı** mal kabulü muaf kalıyor (uyumlu bağ). Kullanıcı bunu ayrıca kabul etti ve ekrandan
  doğrulandı (§10.2).
- AÇIK-M1'e başlanmadı.

## 10. Son inceleme özeti (8 Aralık)

**Durum:** inceleme paketi; **kurulmadı**. Canlıda SQL çalıştırılmadı, main'e birleştirilmedi, yayın yok. İstemci değişikliği yok.

### 10.1 Kurulacak dosyalar ve sha256

| Dosya | sha256 | Ne yapar |
|---|---|---|
| `186-b2-fis-tur-yetkisi-salt-okur.sql` | `51ff2bb3b1bef4b93cc2bac46fb6de56b3b7f01c662fecef7a4fb6f2cd0c9f37` | Yalnız okur. Kim neyi kaybeder; son 90 günün bağımsız / bağlı / tip uyumsuz fişleri ve kurulumdan sonraki karar tahmini |
| `186-b2-fis-tur-yetkisi-uygula.sql` | `006bc36fdef6170bdbe0749aba433cea4737360fd88bcfd5cc4b1c7f09fe0cb5` | `b2_fis_tur_yetki()` işlevi + `car_hareket` BEFORE INSERT tetiği. Yinelenebilir |
| `186-b2-fis-tur-yetkisi-geri-al.sql` | `e712f49860fd036a6653bcebcb64a41338295d80d439f7f6bff397dacb8050c6` | Tetiği ve işlevi siler, veriye dokunmaz. Yinelenebilir |

Sıra (ayrı onay): salt okur → sonucu değerlendir → uygula. Sorun olursa geri al. 185 canlı geçiş sırasından bağımsız; istemci sürümü gerektirmez.

### 10.2 Kullanıcı kararı ve ekran doğrulaması — yalnız stok yetkili mal kabul

**Karar (kullanıcı, 8 Aralık):** yalnız stok yetkili hesap, geçerli Alış siparişinden mal kabul yapabilsin; siparişe bağlı olmayan (bağımsız)
Alış / iade kesemesin.

`claude-b2-mal-kabul-ekran.js`. Aynı şablondan iki kopya oluşturuldu, ikisine de bir tedarikçi ve onun açık Alış siparişi B2-ALIS eklendi
(5 çift × 100 TRY). Stokcu hesabı (yalnız stok kaydetmeli) iki kopyada aynı adımları ekrandan yaptı:

| Adım (Stokcu, ekrandan) | 186 yok | 186 kurulu |
|---|---|---|
| Tedarikçi kartı › Alış › **Siparişten seç** B2-ALIS › Kaydet (mal kabul) | KABUL | **KABUL** |
| Tedarikçi kartı › Alış, sipariş seçmeden (bağımsız Alış) | KABUL | **RET** |
| Müşteri kartı › Alış (iade), siparişsiz | KABUL | **RET** |

- **Mal kabul (186 kurulu):** bir Alış fişi yazıldı. Siparişe bağlı stok girişi +5, kalemin karşılananı +5, tedarikçi bakiyesi −500.
  B2 ret iletisi yok.
- **İki retin her birinde** ölçülenler:
  - yeni fiş yok, ilgili cari bakiyesi farkı 0;
  - tüm veritabanında stok satırı / stok miktarı / cari satırı farkı [0, 0, 0];
  - sipariş kalemi değişmedi;
  - bütünlük denetimleri 0.

  Ekrandaki ileti: "Fiş kaydedilemedi — hiçbir değişiklik yapılmadı (Bu işlem için yetkiniz yok: siparişe bağlı olmayan Alış fişi cari
  bakiyesi yazar (gereken: muhasebe, fişler, cari …))".
- Sonuçlar:
  - 186 yok: **13 / 0** (`claude-b2-mal-kabul-ekran-once-sonuc.txt`);
  - 186 kurulu: **18 / 0** (`claude-b2-mal-kabul-ekran-sonra-sonuc.txt`).

  Kurulu kopyada işlev gövdesinde tip koşulu okundu.
- Etki sorgusu, 186'sız kopyada aynı fişler için iki sınıf verdi (`claude-b2-mal-kabul-salt-okur-sonuc.txt`). Bu, ekrandaki kararla aynı:
  - Stokcu "geçerli bağ" Alış → muaf, etkilenmez;
  - "bağsız" Alış × 2 → KURULUMDAN SONRA YAPAMAZ.

### 10.3 Yetki etkisi (kurulumdan sonra)

| İşlem | Gereken (186 kurulu) | Bugün (186 yok) |
|---|---|---|
| Bağımsız **Alış / iade** (cari kartından, siparişsiz) | muhasebe / fişler / cari kaydetme (K1) | `car_yaz` yedi modülünden biri |
| Bağımsız **Satış** | muhasebe / fişler / cari / sipariş kaydetme (K2) | aynı |
| Ürünsüz Alış / Satış (yalnız cari satırı) | türün kuralı (K3) | aynı |
| **Mal kabul**: Alış ↔ geçerli Alış siparişi | muaf — stok yetkisi yeter (kullanıcı kararı §10.2) | aynı |
| **Sevk**: Satış ↔ geçerli Satış siparişi | muaf | aynı |
| Tip uyumsuz bağ (Alış ↔ Satış siparişi, Satış ↔ Alış siparişi) | muaf değil → türün kuralı | herkese açık |
| Geçersiz bağ (uydurma / iptal / başka cari / başka siparişin kalemi) | muaf değil → türün kuralı (reddedilmez; B2-b ayrı) | herkese açık |
| Üretim teslimi, işçilik, 196 İşi Ver iptali, teslim geri alma, tahsilat, fiş iptali | 186 dokunmaz | aynı |

Hesap bazında, ekrandan ve sunucudan ölçülen değişim:
- Satis, Uretim, YalnizUretim: bağımsız Alış / iade kaybeder.
- Stokcu ve YalnizUretim: bağımsız Satış ve bağımsız Alış kaybeder.
- Muhasebe: değişmez.
- Siparişe bağlı sevk ve mal kabulü dar yetkili hesaplar da yapmaya devam eder.
- Bilinen davranış değişikliği: Depo › Sevkiyat'ta siparişe bağlanamayan koli bağımsız Satış'a düşer, artık K2 ister (§4). Bu tur ekrandan
  yeniden denenmedi.

Canlıdaki gerçek etki (hangi kullanıcı neyi kaybeder, son 90 günde kim etkilenirdi) kurulumdan önce canlıda `salt-okur` ile görülür. Ben
canlıda çalıştırmadım.

### 10.4 Geri dönüş

- `186-…-geri-al.sql` tetiği ve işlevi siler; `car_hareket` yazma kuralı kurulumdan önceki hâline (`car_yaz`) döner.
- Veriye dokunmaz: 186 hiçbir satır yazmaz ya da değiştirmez, yalnız INSERT'i reddeder. Geri almada düzeltilecek veri yok.
- Yerelde uygula ×2 / geri al ×2 / uygula hatasız çalıştı (tetik 1 → 1 → 0 → 0 → 1).
- İstemci değişikliği olmadığı için istemci geri dönüşü gerekmez.
- Ret, eski ve yeni istemcide sunucu iletisiyle görünür.

### 10.5 Açık kalanlar (bu pakette yok)

- **B2-b:** fiş türüne yetkili kullanıcının geçersiz ya da tip uyumsuz bağ yazması bütünüyle engellenmiyor. Bu bağlar muafiyet almıyor ama
  reddedilmiyor.
- Depo › Sevkiyat bağımsız koli yolunun ekrandan yeniden denenmesi.
- AÇIK-M1 ve öteki açık işler.
