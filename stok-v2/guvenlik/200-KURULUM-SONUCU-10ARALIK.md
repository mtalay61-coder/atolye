# 200 — Kurulum sonucu: renk açı tablosu ve 199 (10 Aralık)

Uygulanan liste: `200-SQL-KURULUM-KONTROL-LISTESI.md`. Bütün SQL'leri kullanıcı Supabase SQL Editor'da çalıştırdı. Claude canlı SQL
çalıştırmadı. Aşağıdaki sonuçlar kullanıcının sohbete yapıştırdığı çıktılardır. Sürüm kapısı değişmedi. `surum.json` bu işin parçası
değildi: 1.744.467 aynı gün, ayrı onayla etkinleştirildi (#426, merge `2a2661c`).

Saatler UTC; Türkiye saati = UTC + 3.

## Silme kuralı (kullanıcı, 10 Aralık)

> Geçerli teslimi ve açık verilmiş işi olmayan üretim silinebilir. Teslimleri geri alınmış, işleri iptal edilmiş üretim de buna dahil;
> iptal fişleri kayıtta kalır.

Bu, 9 Aralık kararıyla (DEVAM-NOTU "### ÜRETİM SİLME KORUMASI — KARARLAR") ve kurulan 199'un davranışıyla aynıdır:
- KR158: geçerli teslim varsa ret. Silme işleminin kendi içinde iptal ettiği fiş ya da hareket de geçerli sayılır.
- KR159: personele verilmiş iş varsa ret.
- Daha önce, ayrı bir işlemde iptal edilmiş fiş ve hareketler tek başına silmeyi engellemez. Fiş silinmez, Fişler'de iz olarak kalır.

## Yedek

- **Bu kurulumdan önce güncel bir veritabanı yedeği ALINMADI.** Kullanıcı: Supabase panelinde Backups sayfası yok; "devam edelim".
  Bu kayıt yalnız bu kurulum anı içindir. Daha önce alınmış dökümler ya da yedekler varsa bu kayıt onlar hakkında hüküm vermez, ama
  onlar bu kurulum öncesindeki durumu temsil etmez.
- **Geri yükleme provası YAPILMADI.** Yedeğin geri yüklenebildiği kanıtlanmış sayılmaz.
- Y3 / S1 envanteri yedek değildir. Yalnız sayı ve özet verir.
- Geri dönüş yolu: `urun-renk-gorselleri-geri-al.sql` ve `199-uretim-silme-koruma-geri-al.sql`. İkisi de veri silmez ve ayrı onay
  ister.

## Adımlar ve sonuçlar

| Adım | Ne | Sonuç |
|---|---|---|
| Y3 | 8 envanter "önce", 15:37:03 UTC | alındı (özet aşağıda) |
| Ö1 | 200 ön durum | `f, f, t, t, t, t, f, 1.744.293` — beklenen |
| Ö2 | 199 doğrula | 199 satırları EKSİK; `uretim.uretim_silme_koru` TAMAM; "199 DOĞRULANDI \| hayır" — beklenen |
| R1 | `urun-renk-gorselleri.sql` (b320cce2…097b) | hatasız |
| R2 | dosyanın son SELECT'i | GENEL = **KURULU**; anon 0; authenticated `DELETE,INSERT,SELECT,UPDATE`; TRUNCATE / REFERENCES / TRIGGER 0; tetikleyiciler `arsiv_silinen`, `b3a_yazma_koru`, `urg_satir_koru`; politika `giris_yapmis_hersey {authenticated}` |
| R3 | 200 ön durum | `t, f, t, t, t, t, f, 1.744.293` — beklenen |
| R4 | ekranda açı penceresi | kullanıcı ayrıca bildirmedi. Bkz. aşağıdaki gözlem: tabloda bir satır oluştu |
| K1 | `199-uretim-silme-koruma-uygula.sql` (126cf530…ad07) | "Success. No rows returned" |
| K2 | 199 doğrula | 7 satır TAMAM (iki işlev md5'i beklenenle aynı; 5 tetikleyici etkin), **"199 DOĞRULANDI \| evet"** — **10 Aralık 18:44 Türkiye saati (15:44 UTC)** |
| K3 / S2 | 200 ön durum | `t, f, t, t, t, t, t, 1.744.293` — beklenen; kapı değişmedi |
| S1 | 8 envanter "sonra", 15:45:15 UTC | karşılaştırma aşağıda |

Not: R1 ve K1 sohbet içinden yapıştırıldı. Dosyanın baştaki açıklama yorumları kısaltıldı, çalışan komutlar dosyayla aynıydı. K2'deki
işlev gövdesi md5'leri, kurulan gövdelerin depodaki 199 dosyasıyla aynı olduğunu bağımsız olarak gösterir. R2 yetki ve tetikleyici
durumunu gösterir; gövde özeti karşılaştırmaz.

## Envanter: önce (15:37:03) → sonra (15:45:15)

Yapıda değişen, beklenen:

| Kalem | Önce | Sonra | Neden |
|---|---|---|---|
| public fonksiyon | 194 · `9162f623…` | 197 · `f484488b…` | +3: `urg_satir_koru`, `uretim_iptal_isaretle`, `uretim_hareketli_silme_koru` |
| public tetikleyici | 164 · `b82a2770…` | 171 · `c134de8b…` | +7: renk 3, 199 4 |
| public dizin | 103 · `10673a96…` | 106 · `a83c97ea…` | +3: yeni tablonun anahtarı, `urg_tek_aci`, `urg_urun` |
| public kısıt | 95 · `e0c8e17c…` | 99 · `a85f7376…` | +4: yeni tablonun anahtarı ve 3 kuralı |
| public politika | 85 · `4a6bb03e…` | 87 · `1eb77993…` | +2: `giris_yapmis_hersey` ve RLS işareti |
| tablo `urun_renk_gorselleri` | yok | 1 satır | yeni tablo; satır için aşağıdaki gözleme bakın |

Aynı kalan: auth (users 3, dizin, kısıt, politika, tetikleyici), storage (kova "Uygulama" 2 dosya · 2824984 bayt, dizin, kısıt,
politika, tetikleyici), cron `gun-sonu-raporu`, uzantılar, sunucu 17.6, veritabanı boyutu 31 MB, ve `gunluk` dışındaki bütün public
tabloların satır sayıları.

**Sınır:** satır sayılarının aynı olması, tablo içeriklerinin değişmediğini KANITLAMAZ. Envanter yalnız sayı ve yapı adlarının özetini
verir. Aynı sayıda satırda yapılan güncellemeleri, örneğin bir fişin `iptal` alanının değişmesini, göremez. Bu iki kurulum tasarım
gereği iş tablolarına yazmaz. Bu, dosyaların içeriğinden ve yerel sınamalardan bilinir; canlıda içerik karşılaştırması yapılmadı.

## Gözlemler (ilişkileri doğrulanmadı)

- **G1:** `urun_renk_gorselleri` 15:45:15'te 1 satır. Tablo R1'de (15:37'den sonra) boş oluşturuldu. Satırı kimin, hangi ürüne,
  hangi cihazdan eklediği okunmadı ve bilinmiyor.
- **G2:** `gunluk` 2790 → 2791 (+1). Hangi işlemin yazdığı okunmadı.
- G1 ile G2 arasında ya da bunlarla R4 arasında bir ilişki **doğrulanmadı**. Gerekirse satırların kendisi salt okur bir sorguyla
  okunarak belirlenir; bu yapılmadı.

## Sonraki

- 199 "evet" olduğu için gerçek firmada üretim silme, yukarıdaki kural çerçevesinde serbest. Sunucu kuralı istemciden bağımsız uygular.
- 199 geri alınırsa, `199-uretim-silme-koruma-geri-al.sql` ile ve ayrı onayla, silme yasağı yeniden geçerli olur (12'nin korumaları
  kalır).
- Renk tablosu geri alınırsa (ayrı onay) tablo silinmez, `_kapali` adıyla kapanır. G1'deki satır kapalı tabloda kalır.
- Okuma erişimi: giriş yapmış bütün hesaplar okuyabilir (`giris_yapmis_hersey`). Bu, 9 Aralık kararıyla uyumludur (200 listesi §0
  notu).
