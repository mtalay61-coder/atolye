# 160 — Hammadde renk / ölçü kullanımı: kurulum, yayın ve geri dönüş planı (İNCELEMEYE SUNULDU, 4 Aralık, 2. sürüm)

**Onay durumu:** bu belgedeki HİÇBİR adım için onay yok. Canlı veriye yazma, sunucu kurulumu, yetim rezervasyon temizliği, `main`,
`surum.json` ve yayın ayrı ayrı açık onay ister. Belge yalnız sırayı, doğrulamayı ve geri dönüşü önceden görünür kılar.

Dal: `claude/hammadde-renk-olcu` (taban `main` 147b980 = yayındaki 1.744.114; dal main'in en son hâlini içeriyor, birleşme çakışması yok).
Tasarım ve kurallar: `155-HAMMADDE-RENK-OLCU-TASARIM.md`.

**Sürüm numaraları değişti (2. sürüm):** 1.744.116 yerelde derlenmişti ve dala girmişti; "Belirle" düzeltmesi (§2 ekran testi 2) için
yeniden derlemek gerekti, `yap.sh` girilmiş sürümün üstüne yazmayı reddeder → istemci **1.744.118**. Uygulama yalnız YÜKSEK numaraya geçtiği
için geri dönüş de **1.744.119** oldu (1.744.117 artık 118'den düşük — geçersiz). 1.744.116 ve 1.744.117 hiç yayınlanmadı, dalda yok.

## 1. Bileşenler

| Bileşen | Dosya | Not |
|---|---|---|
| Sunucu paketi | `stok-v2/guvenlik/156-hammadde-renk-olcu-uygula.sql` | Önkoşul: Paket Y + Paket R 17 (dosya kendisi denetler, yoksa hiçbir şey yapmaz). `hy_surum() = 2`. Yeniden çalıştırılabilir. |
| Sunucu geri alma | `stok-v2/guvenlik/156-hammadde-renk-olcu-geri-al.sql` | YALNIZ hiçbir kartın yapısı belirlenmemişken. Bir kartta bile değer varsa REDDEDER (veri kaybı yok). |
| İstemci | `atolye-erp-v1.744.118.html` (SHA-256 `239c84421a081338e4ad4fd109bf5f8a490d1638d8412efb05a02a16fec1fc56`) | Alanları yalnız `hy_surum() >= 2` ise gönderir. |
| İstemci geri dönüş | `atolye-erp-v1.744.119.html` (SHA-256 `6f2f67ee9ab660051ac9443badfefce91aca131d3bc475bc9e2a48e026dd5f88`) | = 1.744.114 kodu (`main` 147b980'dan derlendi). 1.744.114'e göre fark yalnız sürüm numarası / tarih / not / geçmiş kaydı / hata ekranındaki sürüm metni (11 satır). |
| Salt okur | 154 (yapı sınıfı) · 157 (kilit) · 158 (rezervasyon, belirsiz bağlar bölüm 4) · 159 (varyant + reçete uyumu) | Her adımdan önce / sonra çalıştırılabilir. |

## 2. Sınama durumu (yerel)

- 156 sunucu: 98/98 (`test/inceleme/sonuc-hammadde-yapi/156-sunucu.txt`; U3b–U3o rezervasyon sınıfları, belirsiz bağ dahil).
- 156 kurulum / ikinci kurulum / geri alma: LF ve CRLF temiz; değer varken geri alma reddedilir (`156-kurulum-geri-al.txt`).
- Paket R 17 regresyonu son 156 ile (belirsiz bağ kuralı dahil): 9 takım, başlık / zaman damgası dışında birebir; r-sunucu'daki tek kalış G2
  iki şablonda aynı, test düzeneği kaynaklı (155 §8).
- İstemci 1.744.118: `./yap.sh` bütün denetimler temiz; `./test/kosu.sh` (son istemci değişikliğinden SONRA): birim testlerinin hepsi
  (eklenen 4 dahil) temiz, 276 senaryonun 276'sı AYNI, çıkış 0.
- **Ekran testi 1 — geri dönüş istemcisi + 156 kurulu + kart yapısı belirlenmiş** (`ekran-hammadde-yapi-eski-istemci.js`, gerçek yerel
  PostgreSQL, sahte yanıt yok; `ekran-eski-istemci-1.744.119.txt`, 9/9):
  - Renksiz / ölçüsüz belirlenmiş kartta eski istemciden Renk Ekle › Bordo ve Boyut Ekle › 40: sunucu iki yazmayı da KR120 ile reddetti.
    Ekranda bildirim: *"Bordo" rengi bu cihazda eklendi ama sunucuya henüz yazılamadı (KR120: "YAPILI" hammaddesinde bu varyant açılamaz —
    kart RENKSİZ, varyant bir renk kaydına bağlı. Hiçbir şey kaydedilmedi.) — bekleyen kayıtlarda.* Ölçüde aynısı, "kart ÖLÇÜSÜZ".
  - Sunucuda kart alanı ve varyantlar DEĞİŞMEDİ; başka cihaz / yeni oturum kartı eski hâliyle görür.
  - **Bilinen davranış (1.744.114 kodu, bütün KR retlerinde aynı):** reddedilen değişiklik O CİHAZIN yerel kopyasında kalır ve
    "Buluta gönderilemeyen kayıt var: Stok kartları — inceleme gerekiyor (kendiliğinden denenmez)" şeridinde görünür; ayrıntı panelinde
    sunucunun KR120 metni ve "Sunucu bu değişikliği veri kuralı gereği reddetti" açıklaması var. Kendiliğinden yeniden gönderilmez.
    Yönetici "Bu cihazdakini bırak, buluttan yükle" ile cihazı sunucudaki hâle döndürür (sınandı: şerit kalkar, kart sunucudaki gibi).
    Geri dönüş sürümü kodu değiştirmediği için bu davranış da değişmez.
  - Belirlenmemiş kartta (alan boş) eski istemciden renk ekleme bugünkü gibi kabul edildi.
- **Ekran testi 2 — 1.744.118 + 156 kurulmamış** (`senaryo-hammadde-yapi`, altın güncellendi): kartta "Belirle" › Renksiz · Ölçüsüz ›
  Kaydet → *"Renk / ölçü kullanımı BELİRLENEMEDİ: sunucuda hammadde renk / ölçü paketi (156) kurulu değil. Hiçbir şey kaydedilmedi;
  kart belirlenmemiş kalır ve bugünkü gibi çalışır."* İşlev çağrılmadı (0), yerel kart alanı boş, ekran "Belirlenmemiş", seçim açık kalır
  (kaydedilmiş gibi görünmez). Paket soru ile kayıt arasında kaldırılmışsa (işlev 404 / PGRST202): aynı ileti, kart ve ekran aynı.
- 157 / 158 / 159: yerelde iki şablonda, LF + CRLF, 156'lı ve 156'sız; aykırı fikstürlerle. 158'in belirsiz bağ sınıfları (boşluk,
  harf, baştaki sıfır, kimlik eşleşmesi, yalnız boşluk) ayrı fikstürle.

## 3. Kurulum sırası (önerilen; her adım ayrı onay)

**DURUM (4 Aralık):** adım 1 CANLIDA YAPILDI — kullanıcı 156'yı SQL Editor'da kurdu ("Success. No rows returned"); doğrulama: hy_surum 2 ·
yeni sütun 2 · tetikleyiciler hy_kart_koru, hy_varyant_koru, rct_recete_koru_hy · alanı dolu kart 0. Hiçbir kart belirlenmediği sürece
geri alma dosyası tam geri dönüş. Adım 2 (istemci yayını) onay bekliyor.

0. **Ön durum (salt okur):** 157, 158, 159 — sonuçlar sohbete. Beklenen: reçete 0 satır (ya da 159 bölüm 3 boş), açık iş 0;
   158 BELİRSİZ BAĞ sayısı ve bölüm 4 listesi (varsa o kartlar kilitli kalır — otomatik eşleştirme / temizlik yok, kullanıcı inceler);
   159 bölüm 2 yalnız iki karışık kart.
1. **Sunucu: 156 uygula** (SQL Editor, dosyanın tamamı tek seferde). Yayındaki 1.744.114 etkilenmez: bütün kartların alanı boş →
   varyant / reçete / ürün yazması bugünkü gibi (sınama K/B, regresyon; ekran testi 1 adım 4). Doğrulama:
   `select public.hy_surum();` → 2 · 157 yeniden → aynı sonuç.
   Bu aşamada (hiçbir kart belirlenmemişken) geri dönüş: `156-...-geri-al.sql`.
2. **İstemci yayını:** `atolye-erp-v1.744.118.html` main'e, ardından `surum.json` → 1.744.118 (iki ayrı birleştirme; önce HTML Pages'te
   doğrulanır, sonra `surum.json`). 1.744.119 dosyası da aynı birleştirmede Pages'e girer (geri dönüş hazır dursun; `surum.json` ona DÖNMEZ).
   Doğrulama: başlatıcı 1.744.118'i açıyor, SHA-256 eşleşiyor; Stok › Ürün Ekle'de hammadde için "Renk kullanımı" seçimi görünüyor.
3. **Kart kararları (kullanıcı, uygulamada):** her hammadde kartında "Renk / ölçü kullanımı → Belirle". 159 bölüm 1'deki "UYAN seçenekler"
   dışında bir seçim KR122 ile reddedilir (hiçbir şey değişmez). İki karışık kart: önce kullanıcı kararı (§5); otomatik silme /
   birleştirme / düzeltme YOK. Karar verilmeyen kart boş kalır ve bugünkü gibi çalışır.
   **Bu adımda İLK kart belirlendiği anda sunucu paketi 156 KALICI olur** (§4): o andan sonra sunucu tarafı geri alınmaz, sorun ileriye
   doğru düzeltilir.
4. **Reçeteler:** yeniden giriş ZORUNLU DEĞİL. Girilen her yeni / değişen satır kartın yapısına göre denetlenir (KR123). Duran reçete
   varsa 159 bölüm 3 yalnız gerçek uyumsuzlukları listeler.

## 4. Geri dönüş

**Temel kural: bir kartın bile renk / ölçü yapısı seçilmişse 156 KORUNUR.** Geri dönüş yalnız istemcidir; sunucudaki kart değerleri,
tetikleyiciler ve işlevler yerinde kalır. Kart değerlerini silmek bir geri dönüş adımı DEĞİLDİR ve bu planda yer almaz.

| Durum | Yapılacak | Etki |
|---|---|---|
| İstemci sorunu (kart belirlenmiş ya da belirlenmemiş) | `surum.json` → 1.744.119 (dosya önceden Pages'te) | Seçim / Belirle ekranları kalkar; sunucudaki değerler KORUNUR (eski istemci alanı göndermez, olağan ürün yazması alanı değiştiremez — sınama B5). Belirlenmiş kartta yapıya aykırı varyant eklenirse sunucu KR120 ile reddeder; eski istemci bunu anlaşılır gösterir, sunucu değişmez, değişiklik yalnız o cihazda "inceleme gerekiyor" şeridinde kalır (ekran testi 1). Belirlenmemiş kartlar bugünkü gibi. |
| Sunucu sorunu, kart belirlenmiş | 156 KORUNUR. Gerekirse önce istemci 1.744.119; sorun 156'nın üstüne yeni bir düzeltme dosyasıyla (yerel sınama + ayrı onay) giderilir | Veri korunur. Geri alma dosyası zaten reddeder ("geri alma: N kartta") — bu bir koruma, aşılacak engel değil. |
| Sunucu sorunu, HİÇBİR kart belirlenmemiş (yalnız §3 adım 1–2 arası) | önce istemci 1.744.119, sonra `156-...-geri-al.sql` | Tam geri dönüş; kaybedilecek değer yok. |
| Sıra | İstemci ÖNCE geri alınır | 1.744.118 paket yokken alan göndermez ve "Belirle" açık nedenle durur, hiçbir şey kaydetmez (ekran testi 2). |

Geri dönüş istemcisinin ekranında görünmeyen şey: kartın seçilmiş yapısı (alan eski istemcide gösterilmez). Kullanıcı bunu 159 bölüm 1'in
"şu anki alan" sütunundan okuyabilir.

## 5. Karar bekleyen (kullanıcı)

**Kart B KARARI VERİLDİ (4 Aralık, kullanıcı):** renkli / boyut (uzunluk ölçü alanında, Boyut türü; renk × boyut = varyant). Kullanıcı
uygulamadan ölçüsüz sütunu kaldırdı; dört ölçüsüz varyantın hareketi yoktu, sunucuda SİLİNDİ (pasif kalmadı — salt okur sorguyla doğrulandı).
Kalan 4 varyant: 4 renk × aynı Boyut kaydı, etkin, stok 0. Kart B artık tek uyan seçenekli (renkli/boyut); "Belirle" 156 + 1.744.118 sonrası.
Böylece karışık kart yalnız Kart A (pasif, boş bırakılacak).

**Kart A silme denemesi (4 Aralık, canlı, kullanıcı uygulamadan):** ürün silme KR055 ile reddedildi (9 stok hareketi, hepsi İPTAL, net 0),
ama AYNI işlemde iki varyant sunucuda PASİF oldu (önce etkin). Stok etkilenmedi. Bulgu (1.744.114 kodu): (a) silme tek işlem değil — ürün
reddedilirken varyant değişikliği geçti; (b) sunucu reddetse de "Ürün silindi" bildirimi çıktı. Düzeltme ayrı iş, onaysız yapılmadı.
Kart A şimdi: belirlenmemiş, 2 pasif varyant (renksiz/ölçüsüz + renkli/ölçüsüz) → hâlâ KARIŞIK; boş bırakılırsa bugünkü gibi çalışır.

**Canlı 159 sonucu (4 Aralık, salt okur; ham adlar depoya yazılmadı):** 22 hammadde kartı, hepsi belirlenmemiş (∅/∅), pasif varyant 0,
reçete satırı 0 (bölüm 3 boş). 20 kartta TAM BİR seçenek uyuyor (dağılım: renkli/ölçüsüz 9 · renkli/boyut 5 · renkli/beden 2 · renksiz/boyut 2 ·
renksiz/beden 1 · renksiz/ölçüsüz 1). Karışık 2 kart: Kart A (deneme) — renksiz/ölçüsüz 1 + renkli/ölçüsüz 1, stok 0 · Kart B — 4 renk × (ölçüsüz
+ bir Boyut kaydı), 8 varyantın hepsinde stok 0. Kart B için iki uyan yol: renkli/boyut (4 ölçüsüz varyant kalkarsa) ya da renkli/ölçüsüz
(4 Boyut varyantı kalkarsa). Varyantı pasifleştirmek yetmez (KR122 pasifi de sayar); hangisi kalkacak kullanıcı kararı.

1. Karışık iki kart (154 bölüm 2; ham adlar depoda yok): **Kart A** (deneme kartı) — renksiz 1 + renkli 1 varyant, ölçüsüz, kullanılmamış ·
   **Kart B** — 8 renkli varyant, 4 ölçüsüz + 4 Boyut. Varyant listesi 159 bölüm 2'den (canlı, kullanıcı çalıştırır). Seçenekler
   kullanıcınındır: uymayan varyantı elle pasifleştirmek yetmez (pasif de sayılır, KR122); kart boş bırakılabilir.
2. 158 bölüm 4'te BELİRSİZ BAĞ çıkarsa: hangi üretime ait olduğu kullanıcı incelemesiyle; otomatik eşleştirme / temizlik yok.
3. Yetim rezervasyonların (25 satır) temizliği — kilit için gerekmiyor; isteğe bağlı, canlı yazma.
4. Temel katmanda ada bağlı çözüm (R17 `rct_varyant_coz`) ve rezervasyon / ambalaj yarışı — 155 §3 / §6.
