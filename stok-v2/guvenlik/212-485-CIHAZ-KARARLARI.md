# 212 · 485 geçişi — cihaz kararları

Kullanıcı (11 Aralık 2026): "Kullanılan cihazlarda sürüm ile bekleyen/inceleme kayıtlarını kontrol et; kullanılmayanlar için açık
devre dışı kararı kaydet."

**Kural.** `min_istemci_surum` 1.744.485'e ancak `211-485-gecis-cihaz-salt-okur.sql`'in listelediği HER cihaz için aşağıdakilerden biri
yazılıysa yükseltilir:

- **KULLANILIYOR:** cihaz 485'te (211 "485 durumu" = TAMAM) VE cihazın **Kayıt Durumu** ekranında bekleyen / inceleme kaydı yok
  (uygulamanın üstündeki turuncu şerit: tablo çipleri, "inceleme gerekiyor (kendiliğinden denenmez)", "Yeniden dene", "Hata"
  ayrıntısı). Kayıt varsa önce gönderilir; Yönetici bırakırsa bu ayrıca kaydedilir.
- **DEVRE DIŞI (açık karar):** cihaz artık kullanılmıyor. Kararı kullanıcı verir; sorgu ya da "gün önce" sütunu vermez. Cihazın
  bekleyen / inceleme kayıtları Kayıt Durumu ekranından AYRICA kontrol edilir ve sonucu tabloya yazılır.

**Kapı yükselince bekleyen kayda ne olur (düzeltme, 11 Aralık — önceki metin "kayıt kaybolur" diyordu, YANLIŞTI).** Eşik altı
cihazın yazması sunucuda `AT001` ("uygulama eski") ile reddedilir; kayıt SİLİNMEZ: cihazın tarayıcısında bekleyen defterde kalır,
"inceleme" işaretlenir ve Kayıt Durumu'nda görünür (030 `incelemeEkle`; reddedilen yerel hâlin yedeği tutulur). Cihaz 485'e
güncellenince kayıt kendiliğinden yeniden gönderilir (030 `eskiSurumKapisiReddiMi`, v1.744.247; ölçüm DEVAM-NOTU 141). Yani kapı
kaydı kaybettirmez, yalnız cihaz güncellenene kadar sunucuya ulaşmasını bekletir; o süre boyunca diğer cihazlar bu kaydı görmez.
Kayıt yalnız şu iki durumda gider: (1) tarayıcı verileri temizlenirse — **YAPILMAYACAK (kullanıcı kararı 11 Aralık)**; (2) Yönetici
Kayıt Durumu'nda "bırak" derse (onaylı, günlüğe "güvenlik" kaydı düşer).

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
