# 212 · 485 geçişi — cihaz kararları

Kullanıcı (11 Aralık 2026): "Kullanılan cihazlarda sürüm ile bekleyen/inceleme kayıtlarını kontrol et; kullanılmayanlar için açık
devre dışı kararı kaydet."

**Kural.** `min_istemci_surum` 1.744.485'e ancak `211-485-gecis-cihaz-salt-okur.sql`'in listelediği HER cihaz için aşağıdakilerden biri
yazılıysa yükseltilir:

- **KULLANILIYOR:** cihaz 485'te (211 "485 durumu" = TAMAM) VE cihazın ekranında bekleyen / inceleme şeridi yok (tablo çipi,
  "inceleme gerekiyor (kendiliğinden denenmez)", "Yeniden dene" görünmüyor). Şerit varsa önce gönderilir ya da Yönetici bilerek
  bırakır; bu kayıt edilir.
- **DEVRE DIŞI (açık karar):** cihaz artık kullanılmıyor. Kararı kullanıcı verir; sorgu ya da "gün önce" sütunu vermez. Kapı
  yükselince bu cihazdan gelen yazma reddedilir; cihazda gönderilmemiş kayıt kaldıysa o kayıt KAYBOLUR sayılır (sunucuya hiç
  ulaşmamıştır) — bu yüzden "bekleyen kaydı yok / varsa kabul edildi" ayrıca yazılır.

**Gizlilik.** Yalnız cihaz kimliğinin ilk 8 hanesi ve tarayıcı tarifi yazılır; kişi / kullanıcı adı yazılmaz.

**Sınır.** Bekleyen defter ve inceleme listesi cihazın kendi tarayıcısındadır; 211 yalnız günlüğe düşen izleri sayar ("iz 0" ≠ bekleyen
yok). 30 günden eski / hiç yazmayan cihaz 211'de görünmez; onun güvencesi kapıdır.

## Son okuma (207, 8facbe3 sürümü, 11 Aralık)

Son 30 günde eşik (1.744.485) altında **5 cihaz**: 3'ü 1.744.467'de, 2'si daha eski sürümde. Kimlikler bu dosyaya henüz yazılmadı;
211 canlıda çalıştırılınca doldurulur.

## Kararlar

| Cihaz (ilk 8) | Tarif | Son sürüm | Son görülme | 211 izleri | Ekranda şerit | Karar | Karar tarihi |
|---|---|---|---|---|---|---|---|
| _(211 çıktısı bekleniyor)_ | | | | | | KARAR BEKLİYOR | |

Hiçbir cihaz için karar verilmedi; kapı değişmedi (`min_istemci_surum` 1.744.293).
