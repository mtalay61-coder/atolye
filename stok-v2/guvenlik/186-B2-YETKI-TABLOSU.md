# B2 — Alış / Satış (iade) fişi yetki tablosu ve sunucu önerisi 186

7 Aralık 2026. **İnceleme belgesi; kurulmadı.** Canlı Supabase'e, main'e, yayına dokunulmadı.
Kurulum ayrı ve açık onay ister; 185 canlı geçiş sırasından bağımsızdır (§7).

Kaynak bulgu: `test/inceleme/CLAUDE-DORT-KULLANICI-DOGRULAMA.md` §4 B2 — yalnız stok / sipariş / üretim
kaydetmesi olan hesap müşteri kartından **Alış (iade) fişi** kesebiliyor ve bu fiş cari bakiyesini yazıyor.

Kural (kullanıcı, 7 Aralık):
- Alış / iade fişini, ilgili fiş türüne açık yetkisi olan kullanıcı oluşturabilsin.
- Üretim veya stok yetkisi tek başına, cari kartından bağımsız alış / iade kesmeye yetmesin.
- Üretim teslimi ve sevkin kendi işlemleri içindeki cari yazmaları korunsun.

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

"Bağımsız": `stk_fis.siparis_id` boş VE fişin hiçbir stok satırında `siparis_id` / `kalem_id` yok.

## 3. Profil × işlem matrisi

Ö = ölçüldü (yerel PG + Chromium ya da JWT'li sunucu çağrısı), T = §1 kurallarından türetildi.

| Profil (kaydetme modülleri) | Üretim teslimi | Sevk (siparişe bağlı) | Bağımsız Alış (iade) | Bağımsız Satış | Tahsilat |
|---|---|---|---|---|---|
| Satis (siparis, uretim, stok) | evet → evet (Ö) | evet → evet (Ö) | **evet → HAYIR** (Ö) | evet → evet (Ö) | hayır → hayır (Ö) |
| Planlama (siparis, uretim, stok) | evet → evet (T) | evet → evet (T) | evet → HAYIR (T) | evet → evet (T) | hayır → hayır (T) |
| Uretim (uretim, stok, siparis) | evet → evet (Ö) | evet → evet (T) | **evet → HAYIR** (Ö) | evet → evet (Ö, sunucu) | hayır → hayır (Ö) |
| Muhasebe (cari, muhasebe, fisler, siparis) | evet → evet (T) | evet → evet (T) | evet → evet (Ö) | evet → evet (Ö, sunucu) | evet → evet (Ö) |
| Stokcu (yalnız stok) | evet → evet (T) | evet → evet (T) | **evet → HAYIR** (Ö, sunucu) | **evet → HAYIR** (Ö) | hayır → hayır (Ö) |
| Yönetici | evet → evet | evet → evet | evet → evet | evet → evet | evet → evet |

"bugün → 186 sonrası".

Dikkat: Satis ve Uretim profilleri `siparis` kaydetmesi taşıdığı için K2 gereği bağımsız Satış'ı **yapmaya devam
eder**. Satış'ı da daraltmak istersen K2'den `siparis` çıkarılır (karar noktası).

## 4. Öneri — 186 (tek tetik)

`car_hareket` üzerinde BEFORE INSERT tetiği `b2_fis_tur_yetki`. Satırın `fis_id`'si `fis.aktif` oturum
ayarından varsayılan değerle dolar (varsayılanlar BEFORE tetiğinden önce uygulanır; yerelde doğrulandı).

1. Fiş türü Alış ya da Satış değilse → geç.
2. Fiş siparişe bağlıysa (başlık ya da herhangi bir stok satırı) → geç (sevk / teslim korunur).
3. Kullanıcının gereken modüllerden birinde kaydetmesi varsa → geç (Yönetici her zaman geçer).
4. Yoksa 42501: "Bu işlem için yetkiniz yok: siparişe bağlı olmayan <tür> fişi cari bakiyesi yazar (gereken: …
   modüllerinden birinde kaydetme). Hiçbir şey değişmedi." İşlem bütünüyle geri alınır (stok satırları dahil).

Neden tetik: fişin cari ayağı `fis_tek_kes`, `fis_kes`, `fis_kes_rez` ve eski istemci yollarının hepsinde
`car_hareket`'e INSERT ile yazılıyor. Tek noktada denetlemek her yazma yolunu kapsar; tek tek RPC gövdelerine
dokunmaz (178 / 180 gövdeleriyle çakışmaz).

Karar noktaları (öneri kalın):

- **K1** Alış = **muhasebe / fişler / cari**.
- **K2** Satış = **muhasebe / fişler / cari / sipariş** (sipariş: satış ekibi bağımsız satış kesebilsin). Daha dar
  istersen `siparis` çıkar.
- **K3** Ürünsüz kayıt (yalnız cari satırı) aynı türün kuralına tabi: **evet**.

Davranış değişiklikleri (kurulumdan önce bilinmeli):

- Depo › Sevkiyat'ta siparişe bağlanamayan koli bağımsız Satış fişine düşüyor; artık K2 ister.
- Eski istemciler aynı 42501 reddini görür (ileti sunucudan gelir; istemci değişikliği gerekmez).
- `zatenVar` yetki denetiminden önce dönüyor: aynı istek kimliğiyle **önceden kaydedilmiş** fişin sonucunu
  döndürür, yeni yazma yapmaz — zararsız.
- Fiş iptali etkilenmez (UPDATE).
- Geçmiş kayıtlara dokunulmaz; otomatik düzeltme yok.

## 5. Kapsam dışı (açık soru)

Cari bakiyesi yazan ve bugün **herhangi bir modülde kaydetme** ile açık kalan diğer türler: Maaş, Mesai,
İşçilik (elle), Gider, Gelir, Cari virmanı, Çek türleri (kasa ayağı olanlar `kas_yaz` ile zaten sınırlı).
186 bunlara dokunmaz. Aynı ilke uygulansın mı, senin kararın; istenirse tetikteki `case`'e tür eklenir.

## 6. Testler (yerel; canlı değil)

| Test | Ne | Sonuç |
|---|---|---|
| `claude-b2-yetki-sunucu.js` | `erp.cjs` gerçek yükleri (Ürünsüz Alış / Satış, Tahsilat K1), JWT + `authenticated` rolü, ROLLBACK; bugün vs 186 | 28 / 0 |
| `claude-b2-yetki-ekran.js` ONERI=0 | Ekrandan: teslim, sevk, müşteri kartı Alış (Satis / Uretim / Muhasebe), Satış (Stokcu / Satis) — bugünkü sunucu | 15 / 0 |
| `claude-b2-yetki-ekran.js` ONERI=1 | Aynı adımlar, 186 kurulu: Satis / Uretim Alış ve Stokcu Satış reddedilir, ileti gerekeni söyler, fiş yok, bakiye farkı 0; teslim / sevk / Muhasebe Alış / Satis Satış kabul | 18 / 0 |
| 186 uygula / geri al / salt okur | Yerel kopyada, art arda iki kez | temiz, yinelenebilir |

Her ekran adımından sonra bütünlük: fişsiz stok / cari / kasa, çift istek / stok / cari / kasa, eksi — hepsi 0.

## 7. Kurulum (ayrı onay)

Sıra: önce `186-…-salt-okur.sql` (canlıda kim neyi kaybeder; son 90 günde bağımsız Alış / Satış kesen
kullanıcılar ve "KURULUMDAN SONRA YAPAMAZ" işareti) → kararlarını ver (K1–K3) → `186-…-uygula.sql` →
sorun olursa `186-…-geri-al.sql` (tetiği ve işlevi siler; veri değişmez).

185 canlı geçiş sırasından bağımsızdır; istemci sürümü gerektirmez. Ben canlıda SQL çalıştırmıyorum.
