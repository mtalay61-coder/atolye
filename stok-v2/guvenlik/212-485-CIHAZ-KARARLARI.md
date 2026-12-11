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

211 ilk okuma: 11 Aralık 2026, `surum.json` 485'e alındıktan (#428, `0d299f0`) birkaç saat sonra. Son 30 gün, günlükteki son kayda göre.
Bir cihaz 485'e geçip henüz günlüğe yazmadıysa son sürümü eski görünür; "EŞİK ALTI" tek başına güncellenmedi demek değildir.

| Cihaz (ilk 8) | Tarif | Son sürüm (günlük) | Son görülme | Kayıt | 211 izleri (inceleme / bekliyor / belirsiz / bırakıldı) | Kayıt Durumu (ekran) | Karar | Karar tarihi |
|---|---|---|---|---|---|---|---|---|
| cihaz-8p | Chrome · bilgisayar | **1.744.485** (3. okuma; ilk okumada 467) | 2026-12-11 15:51 UTC (ekranda 18:51) | 1034 | 0 / 0 / 0 / 3 | boş (kullanıcı ekran görüntüsü 18:51 sonrası: 1.744.485, turuncu şerit yok) | **KULLANILIYOR** | 2026-12-11 |
| cihaz-xh | Chrome · telefon | 1.744.485 | 2026-12-11 15:32 UTC (3. okuma) | 494 | 0 / 0 / 0 / 3 | boş (kullanıcı ekranı, 1.744.485) | **KULLANILIYOR** | 2026-12-11 |
| cihaz-a7 | Chrome · bilgisayar | 1.744.467 | 2026-12-10 14:42 | 679 | 0 / 0 / 0 / 0 | bakılmadı | **DEVRE DIŞI** (birkaç gün girilmeyecek) | 2026-12-11 |
| cihaz-33 | Safari · telefon | 1.744.118 | 2026-12-04 09:43 | 5 | 0 / 0 / 0 / 0 | bakılmadı | **DEVRE DIŞI** (birkaç gün girilmeyecek) | 2026-12-11 |
| cihaz-dr | Edge · bilgisayar | 1.744.110 | 2026-12-02 22:22 | 97 | 0 / 0 / 0 / 0 | bakılmadı | **DEVRE DIŞI** (birkaç gün girilmeyecek) | 2026-12-11 |
| (kimliksiz) | — | — | — | 16 | — | — | BİLGİ (cihaz kimliği olmayan günlük kaydı) | |

"bırakıldı" = son 30 günde o cihazda Yönetici'nin onaylayarak bıraktığı inceleme / bekleyen kaydı (bilinçli; kayıp değil). Bu okumada
hiçbir cihazda inceleme, bekliyor ya da belirsiz izi yok. Kullanıcı 11 Aralık'ta bir cihazın ekranında 1.744.485 ve boş şerit gösterdi;
hangi satır olduğu henüz eşlenmedi.

**Kullanıcı kararı (11 Aralık, 2. okumadan sonra):** "chrome telefon giriş yaptı, devre dışı onlar girmezler bi kaç gün" —
cihaz-xh = az önce giriş yapan Chrome telefon (2. okumadaki tek yeni kayıt, 15:16). cihaz-a7, cihaz-33, cihaz-dr DEVRE DIŞI: birkaç gün
kullanılmayacaklar. Bu, kalıcı kapatma değil, "kapı adımında beklenmez" kararıdır. Bu cihazların Kayıt Durumu'na bakılmadı; 211'de üçünde de
inceleme / bekliyor / belirsiz izi 0 (iz 0 ≠ bekleyen yok). Tarayıcı verileri TEMİZLENMEZ. Döndüklerinde: uygulama açılışta `surum.json`'u
okuyup 485'e geçer; cihazda bekleyen kayıt varsa kapı reddi (AT001) güncellemeden sonra kendiliğinden yeniden gönderilir; o ilk açılışta
Kayıt Durumu kontrol edilir ve sonucu buraya yazılır. cihaz-8p (Chrome · bilgisayar): 15:51 UTC'de (ekranda 18:51, Türkiye saati) 485'le giriş yaptı (günlük kaydı; 211 3. okumada TAMAM), ekranında şerit yok → KULLANILIYOR.
Kapı önkoşulu (her cihaz 485'te ya da kayıtlı devre dışı kararıyla) bu kayıtla SAĞLANDI; 211 kapıdan hemen önce bir kez daha okunur.

**211 3. okuma (11 Aralık, 15:51 UTC sonrası):** 8p ve xh TAMAM (485); a7 (467), 33 (118), dr (110) EŞİK ALTI — üçü de devre dışı kararlı,
son görülmeleri değişmedi. Hiçbir cihazda inceleme / bekliyor / belirsiz izi yok. 211'deki saatler UTC; uygulamanın Günlük ekranı Türkiye
saatiyle (+3) gösterir.

Not: cihaz kimliği "cihaz-" önekiyle başladığı için ilk 8 hane yalnız 2 ayırt edici karakter taşıyor; bu okumada 5 cihaz ayrışıyor.

Kapı değişmedi (`min_istemci_surum` 1.744.293).

## Kapı adımı (11 Aralık 2026)

Kullanıcı onayı: "207'de kapı dışında açıklanamayan DUR yoksa, yalnız kapıyı 293'ten 485'e yükseltme adımını onaylıyorum. 210 ve 208
bu onaya dahil değil." Dosya `213-kapi-485-uygula.sql` (sha256 `50d2844320cbc6e8402826a4b7182624a4dbf396d4f0671f578315c49b6d8b4d`).

- **207 önce:** tek DUR kapı satırı (1.744.293); 5 CİHAZ'da 3 KARAR = cihaz-33 / a7 / dr (yukarıda DEVRE DIŞI kararlı → açıklanmış);
  1 GÖVDE satırları bugünkü önceki okumayla aynı (TAMAM / yalnız CR farkı; 210 satırları "210 öncesi"); 210 nesneleri yok; damga dolu;
  tetikleyiciler açık; KR161 / KR162 adayı 0; satır 80–83 = 0.
- **213 sonucu (kullanıcının çalıştırdığı):** `stk_ayar` tekil → `min_istemci_surum` = **1.744.485**.
- **207 sonra:** tek fark kapı satırı → TAMAM (1.744.485). Diğer her satır "önce" ile aynı (3 cihaz KARAR'ı devre dışı kararıyla kalır —
  o cihazlar dönüp 485'e geçince düşer). DUR satırı yok.

210 ve 208 KURULMADI; her biri ayrı onay. İkisi birlikte gerekli (208 kurulmadıkça teslim–silme kilitlenme riski kapanmış sayılmaz).

**Kapı sonrası canlı deneme (kullanıcı):** 485'teki cihazdan sipariş girildi — "sorun yok" (hata yok). Kapı 485 istemcisini engellemedi.

## 210 kurulumu (11 Aralık 2026)

Kullanıcı onayı: "SHA-256'sı 15724866cde92d5b331a38fb16d47aca86baf98239c625f2ba1b4defedb1869c olan 210 kurulumunu onaylıyorum. Sıra: 207 → 210 → 207.
Açıklanamayan DUR veya SQL hatasında duracağız. 208 bu onaya dahil değil."

- **207 önce:** kapı sonrası okumayla aynı; DUR yok; 210 ön koşulları tutuyor (beş gövde "önce", 210 nesnesi yok, kapı 1.744.485, damga dolu).
- **210 sonucu (kullanıcının çalıştırdığı):** "Success. No rows returned" — ön ve son denetim geçti, işlem işlendi.
- **207 sonra:** CR'siz md5'ler 210 değerinde — rez_tuketim_uygula 2d705c9b…, fis_kes_rez 9d71a7a9…, rez_fis_iptal_tetik fb39c643…, fis_iptal_rez
  5decbaba…, rez_sunucu_kilit a4a93f3c…, rez_sunucu_hesap 0e06ac46…, rez_sunucu_tetik 30b42b56…. Ham md5'ler farklı = editör satır sonlarına CR
  ekledi (önceki kurulumlardaki gibi; "yalnız CR farkı"). Değişmeyenler: rez_tuketim_tamamla b8dd4c4d…, 208'in işlevleri (fis_iptal_toplu,
  uretim_plan_geri_al, uretim_sil, fis_iptal, fis_bag_coz) "önce" değerinde, b4 / fis_kes / koru / bump / rez_satirlari aynı. 210 nesneleri
  (31–36) VAR. Kapı, damga, tetikleyiciler TAMAM. KR161 / KR162 adayı 0, satır 80–83 = 0. KARAR yalnız devre dışı üç cihaz. DUR yok.

208 KURULMADI (ayrı onay). 208 kurulmadıkça teslim–silme kilitlenme riski (uretim_plan_geri_al dar penceresi) kapanmış sayılmaz.

**210 sonrası canlı deneme (kullanıcı, 11 Aralık):** ÜRT-261211001 Kesim adımı teslim edildi, hata / KR iletisi yok. İletide yalnız elle verilen
tüketimler ve "artan stoğa döndü: Astar Dana 4 Desi" var (artan kutusu 485'te boş gelir — H3; 4 Desi teslimde girildi / öneri uygulandı).
"rezervasyonsuz" ya da "rezervasyon kapandı" parçası yok. Sunucu hesabının bu fişi işleyip işlemediği (rez_sunucu_fis / rez_tuketim_iz)
bu iletiden anlaşılmaz — ayrıca salt okur sorguyla bakılmadı.
**214 (ÜRT-261211001) sonucu (kullanıcı):** üretim 10003 bir satış siparişine REZERVASYONLA bağlı değil (rezervasyon_siparis_id boş) →
rez_sunucu_fis YOK, iz 0, rezervasyon 0 — beklenen; bu teslim 210'un sunucu hesabını SINAMADI. Fiş: 10 malzeme çıkışı (reçete / elle verilen),
3 ek malzeme çıkışı (Deri Baskı 4, Napa 6, Süet 1 Desi), 1 artan iadesi (Astar Dana 4 Desi). GÖZLEM (kod, düzeltilmedi): teslim iletisinin
malzeme özeti (079 `hareketOzet`) yalnız reçete / elle verilen tüketimini listeler; ek malzeme satırları iletide görünmez (kayıtta var).
Sıradaki deneme: rezervasyonlu üretim 10004 — 215 önce → teslim → 214 (yeni fiş) → 215 sonra.
**215 (üretim 10004, teslimden önce) sonucu (kullanıcı):** 1 üretim eşleşti; rezervasyon bağı BOŞ, rezervasyon 0 → 10004 de 210'u sınamaz.
Ekrandaki "Rezerve" etiketi (310 üretim kartı, atama satırı) atama düzeyindedir — "bu atama için gereken hammadde ve işçilik rezerve edildi";
satış siparişi stok rezervasyonu (uretim.rezervasyon_siparis_id) DEĞİL. 210'u sınayan teslim, satış siparişinden planlanmış (rezervasyonlu) bir
üretimde olur.

## 210 canlı akış doğrulaması — BEKLİYOR (11 Aralık, kullanıcı kararı)

Kullanıcı: "Yeni test siparişi açma. 10004 olağan iş kapsamında teslim alınırsa, oluşan fişi 214 ile kontrol edelim. Artan yalnız fiziksel
olarak geri alınmışsa girilsin. 210'un canlı akış doğrulamasını 'bekliyor' olarak kaydet; ilk gerçek rezervasyonlu teslimde önce/sonra ölçelim."
- 210 kurulumu doğrulandı (207); sunucu hesabının CANLI AKIŞTA çalıştığı HENÜZ ölçülmedi (10003 / 10004 rezervasyonsuz).
- İlk gerçek rezervasyonlu teslimde: 215 (önce, o üretimin numarasıyla) → teslim → 214 (yeni fiş) → 215 (sonra). Deneme siparişi AÇILMAZ.
- 10004 olağan işle teslim alınırsa fişi 214 ile kontrol edilir (H3 / artan; rezervasyon etkisi yok).

## 208 ön hazırlık (11 Aralık)

- Özet düzeltmesi: sohbet özetinde fis_bag_coz "sonra" parmak izi `e2753656…` diye YANLIŞ yazılmıştı. Dosyadaki değer (208 başlık satırı 40,
  önkoşul satırı 54; 207 satır 45; 209 satır 26): `e275a6565780201360dbeb5e5e449405`. Yerelde den210 kopyasına (canlı 178 + 210 gövdeleri)
  208 kurulup ölçüldü: fis_bag_coz e275a656…, uretim_sil 28854064…, uretim_plan_geri_al ba347e5f…, fis_iptal 2aa4db57…, fis_iptal_toplu
  0f7262e7… (= dosya); 210 gövdeleri değişmedi; 209 "208 KURULU — tutarlı"; yeniden çalıştırma geçti; geri alma geçti, 209 "208 kurulu değil — tutarlı".
- Kurulum ayrı onay; ön kontrol 207 + 209 (209 canlıda ilk kez koşulacak).
- **208 ön kontrol (canlı, kullanıcı):** 207 = 210 sonrası okumayla aynı (DUR yok; 208'in beş satırı "önce"; KARAR yalnız devre dışı üç cihaz).
  209 (canlıda ilk koşu) = yerel 208 öncesi beklenenle aynı: 1–20 AYNI (2/3/6/7/8 "208 öncesi"), 30 "208 kurulu değil", 31–37 evet / var / 0 /
  true, 99 "tutarlı — 208 kurulu değil". Bilgi: 40 = 3 Yönetici · 0 Yönetici olmayan (yerel 1 · 1), 41 = 200 işlev (yerelle aynı). DUR yok.
  208 kurulum onayı bekleniyor.

## 208 kurulumu (11 Aralık 2026)

Kullanıcı onayı: "SHA-256'sı 23108159a8678443135f29ccd377c37b199328e876b3f421019d14157ea55935 olan yalnız 208 kurulumunu onaylıyorum. … Hata
çıkarsa duracağız; geri alma bu onaya dahil değil."
- **208 sonucu (kullanıcının çalıştırdığı):** "Success. No rows returned".
- **207 sonra:** beş işlev 208 değerinde (CR'siz): fis_iptal_toplu 0f7262e7…, uretim_plan_geri_al ba347e5f…, uretim_sil 28854064…, fis_iptal
  2aa4db57…, fis_bag_coz e275a656… (ham md5 farklı = editörün eklediği CR, "yalnız CR farkı"). 210 gövdeleri / nesneleri, tamamla, b4, fis_kes,
  koru, bump, rez_satirlari DEĞİŞMEDİ. Kapı, damga, tetikleyiciler TAMAM. KR161 / KR162 / 80–83 = 0. KARAR yalnız devre dışı üç cihaz. DUR yok.
- **209 sonra:** 2 / 3 / 6 / 7 / 8 "AYNI (208)", 30 "208 KURULU (beşi de 208 gövdesi)", 31–37 aynı, 99 "tutarlı — 208 kurulu". Bilgi 40 = 3 · 0, 41 = 200.
- Böylece 210 + 208 birlikte canlıda (yerel ölçüm: teslim–silme 20/0, 208 yarışı 28/0). 210'un CANLI AKIŞ doğrulaması hâlâ BEKLİYOR
  (ilk gerçek rezervasyonlu teslim). Geri alma dosyaları (210 / 208) ayrı onay.

## Geçiş kapanışı ve bekleme kararı (11 Aralık 2026, kullanıcı)

"Paylaşılan 207/209 sonuçlarına göre kurulum geçişi tamam: 485 yayında, kapı 485; 210 ve 208 kurulu ve gövdeleri doğrulanmış. Stok–üretim
işlerini sürdürebilirsiniz. Kalan doğrulama, ilk gerçek rezervasyonlu teslimde sunucu hesabının doğru çalıştığını görmek: 215 → olağan teslim →
oluşan fiş için 214 → yeniden 215. Bunun için ayrıca test siparişi açmayın. Bağsız 10004 teslimi, 210'un rezervasyon hesabını doğrulamaz.
Claude yeni geliştirme başlatmadan bu gerçek akışın ölçümünü beklesin. Sunucuda eksi stok engeli, alış rezervasyonu hesabı ve personelde kalan
malzeme takibi hâlâ açık; tüm stok yolları kusursuz ilan edilmiş değil."
- Durum: KURULUM GEÇİŞİ TAMAM. 210 CANLI AKIŞ DOĞRULAMASI BEKLİYOR. YENİ GELİŞTİRME YOK (ölçüme kadar).
- Açık: sunucuda eksi stok engeli, alış rezervasyonu hesabı, personelde (ustada) kalan malzeme takibi; ayrıca R2b, üretimsiz kilit sırası.

## 210 sunucu hesabı — deneme siparişiyle canlı ölçüm (11 Aralık 2026)

Kullanıcı: SAT-1020 "deneme için açıldı" (cari "Test Müşterisi"); bağlı üretim 10009 (27162 D · 1054 Kahve Süet/Vizon Yılan · 8 çift).
Sıra: 215 (önce) → Kesim teslimi → 215 (sonra) → 214 (ÜRT-261211002). Sorgular: 215 / 214 dosyalarının yalnız hedef satırı değişmiş kopyaları
(215-10009 sha256 f3de7679…35f4; 214-ÜRT-261211002 sha256 336bd747…1632). Yalnız SELECT.
- **215 önce:** bağ dolu (SAT-1020), 28 rezervasyon satırı, hepsi tüketilen 0; KR161 yok (alış rezervasyonu yok); çok anahtarlılar Deri 2 (renk
  kimlikleri dolu, farklı), Fort-Bombe 2 (renk dolu), Sünger 2 / Fuspet 5 / Taban 5 (ölçü dolu); fiş yok.
- **215 sonra:** Kesim'in 9 rezervasyonu tüketilen = miktar, kalan 0 (Astar 168, Deri Kahve Süet 128, Deri Vizon Yılan 56, Fort-Bombe 0,1 /
  0,08, Jut 0,2, Sünger 0,04 / 0,1, Takviye 0,4448); diğer 19 satır 0. Fiş ÜRT-261211002 · sunucu kaydı VAR · iz 9.
- **214 (ÜRT-261211002):** 9 çıkış / 0 ek malzeme / 3 iade / 0 giriş. İz 9 / 0 geri alınmış; her iz tek rezervasyona ("kes", 0 → miktar).
  Net tüketim reçeteden fazla: Astar −200 + 30 = 170 (rez 168), Deri Vizon −100 + 40 = 60 (rez 56), Deri Kahve Süet −150 + 20 = 130 (rez 128)
  → rezervasyon miktarında kesildi (fazla 2 / 4 / 2 rezervasyona yazılmadı). Diğer altı malzeme net = reçete. KR162 durdurmadı; iki renkli Deri,
  iki çeşit Fort-Bombe, iki ölçü Sünger doğru satırlara düştü.
- **Sonuç:** 210 sunucu hesabı canlıda (deneme siparişiyle) beklendiği gibi çalıştı: bağlı üretim fişi → sunucu kaydı, satır başı iz, iade
  düşüldükten sonra net tüketim, rezervasyon miktarında üst sınır. Kullanıcının "ilk gerçek rezervasyonlu teslim" adımının bunun yerine geçip
  geçmediği KULLANICI KARARI (karar verilmedi; Claude saymadı). Kapsam dışı kalan: iptal / geri alma ile izin geri dönüşü bu ölçümde yok.

## 210 canlı teslim hesabı doğrulaması — KAPANDI (11 Aralık 2026, kullanıcı kararı)

Kullanıcı: "210'un canlı teslim hesabı doğrulamasını bu ölçümle kapat. Kapsamı açık yaz: renk/ölçü ayrımı, iade ve rezervasyonu aşan tüketim
doğrulandı; canlı geri alma ve eşzamanlılık bu ölçümde sınanmadı. Genel stok denetimi tamamlandı deme."
- **Kanıt:** deneme siparişi SAT-1020 / üretim 10009 / ÜRT-261211002 (yukarıdaki bölüm; 215 önce + sonra, 214).
- **DOĞRULANDI (canlı):**
  - Renk / ölçü ayrımı: aynı siparişte aynı malzemenin birden çok anahtarı. İki renk Deri, iki çeşit Fort-Bombe, iki ölçü Sünger; her çıkış
    yalnız kendi rezervasyonuna düştü, KR162 durdurmadı.
  - İade: artan iadesi tüketimden düşüldü (net = çıkış − iade).
  - Rezervasyonu aşan tüketim: net tüketim rezervasyondan büyükken (Astar 170 / 168, Deri Vizon Yılan 60 / 56, Deri Kahve Süet 130 / 128)
    tüketilen rezervasyon miktarında kaldı; fazlası rezervasyona yazılmadı.
  - Sunucu kaydı (rez_sunucu_fis VAR) ve satır başı iz (9 rezervasyon → 9 "kes" izi).
- **SINANMADI (bu ölçümde; canlı geri alma kısmı deneme kapanışından sonra GÜNCELLENDİ — aşağıda "210 kapsamı — güncelleme"):** canlı geri alma (teslim geri alma / fiş iptalinde izin tersine dönmesi), eşzamanlılık (iki cihaz, yarış). Yerel
  sınamaları kayıtta; canlıda ölçülmedi.
- **TAMAMLANMADI:** genel stok denetimi. Açık işler aynı: sunucuda eksi stok engeli, alış rezervasyonu hesabı, personelde (ustada) kalan
  malzeme takibi, R2b, üretimsiz kilit sırası. KR161 / KR162 / KR163 geçici güvenli duruş (kalıcı iş kuralı değil).
- Durum: 210 CANLI TESLİM HESABI DOĞRULAMASI KAPANDI (yukarıdaki kapsamla). "İlk gerçek rezervasyonlu teslim" beklemesi bu kararla kalktı.

## Deneme 10009 kapanış planı — HAZIR, ONAY BEKLİYOR (11 Aralık 2026)

Kullanıcı: "Deneme siparişi ve 10009'a şimdilik dokunma. Olağan geri alma yoluyla kapatmak için önce/sonra kontrollerini ve beklenen
stok–rezervasyon bakiyelerini hazırla; onay gelmeden uygulama."
- Kontrol: `216-deneme-10009-kapanis-salt-okur.sql` (sha256 9b0d0b046897ad8e322942898f5e705d25fbc15f5f72f0192b8b895d35cc2fc3; tek SELECT,
  kimlikler sabit — üretim silindikten sonra da ölçer; kişi adı yok). Her adımdan önce ve sonra aynı dosya. Yerelde (den210 kopyası, örnek veri)
  beş durumda sınandı: başlangıç / A / B / C / D — bölümler beklenen gibi değişti; bu, sorgunun okumasını sınar, canlı işlevlerin davranışını değil.
- Yol (kod: 100-app `teslimGeriAlGovde` → 078 `fisIptalTopluGonder` → `fis_iptal_rez`; 076 `uretimSilmeEngeli` / `uretim_plan_geri_al`; 088 / 087):
  - **A** Kesim · "Teslimi geri al": ÜRT-261211002 ve 12 satırı iptal. 210 `rez_fis_iptal_tetik` her "kes" izini tersine çevirir
    (tüketilen = max(şimdiki − artış, 0)), izi geri alınmış işaretler, "iptal" izi yazar. Fiş "kes" izi taşıdığı için istemcinin rezervasyon
    farkı uygulanmaz (`fis_iptal_rez` v_eski boş).
  - **B** Kesim · "İş vermeyi iptal et" (`is_verme_iptal`): atama kalkar; stok / rezervasyon değişmez (214: üretimin tek fişi teslim fişi).
  - **C** "Üretimi sil" (`uretim_plan_geri_al`): ancak geçerli teslim ve verilmiş iş kalmayınca (076 / sunucu 199). Üretim ve 28 rezervasyon
    silinir, SAT-1020 kalemlerinin planlama bağı boşalır; iptal fiş iz olarak kalır.
  - **D** SAT-1020: onay penceresinin önerdiği yol (fiş girişi yoksa silme, varsa iptal — 088). Ayrı karar.
- Beklenen (216 bölümleri):

| Bölüm | Şimdi | A sonrası | B sonrası | C sonrası |
|---|---|---|---|---|
| 1 ÜRETİM | VAR · Kesim · bağ dolu | aynı | aynı | YOK |
| 2 ATAMA | Kesim verildi evet · teslim alındı evet | teslim alındı hayır | Kesim ataması yok | 0 |
| 3 FİŞ | GEÇERLİ · 12 satır · iptal 0 · sunucu VAR; 1 / 0 | İPTAL · 12 / 12 iptal; 0 / 1 | aynı | aynı |
| 4 İZ | kes 9 / 0 · iptal 0; artış 352.9648 · 0 | kes 0 / 9 · iptal 9; 0 · −352.9648 | aynı | aynı |
| 5 REZERVASYON | 28 · 352.9648 · 9 | 28 · 0 · 0 | aynı | 0 · 0 · 0 |
| 6 STOK | net etki: Astar −170, Deri KS −130, Deri VY −60, Fort D −0.1, Fort E −0.08, Jut −0.2, Sünger 4 −0.04, Sünger 8 −0.1, Takviye −0.4448 | her varyant: stok = A öncesi "beklenen"; geçerli net 0 | aynı | aynı |
| 7 CARİ | ölçülecek | geçerli olanlar iptal | aynı | aynı |
| 8 SİPARİŞ | Bekliyor · planlama bağı dolu | aynı | aynı | bağ 0 |
| 9 BAĞ | rezervasyon bağlı geçerli hareket > 0 | 0 | 0 | 0 |

- DUR: bir adım hata verir ya da sonuç tablodan ayrılırsa sonraki adıma geçilmez; tekrar denenmez, ekran paylaşılır. A ile önce ölçümü
  arasında bu dokuz varyanta başka hareket olursa stok karşılaştırması o hareket kadar kayar (önce ölçümü A'dan hemen önce).
- Bu kapanış, canlı geri almanın (iz tersine) İLK ölçümü olur; 210 kapanışının "sınanmadı" maddesi ancak kullanıcı kararıyla güncellenir.

### Deneme kapanışı — A uygulandı (11 Aralık 2026, kullanıcı onayı yalnız A için)

Kullanıcı: "Yalnız SAT-1020 / üretim 10009'daki Kesim tesliminin 'Teslimi geri al' işlemini onaylıyorum. … B, C ve D bu onaya dahil değil."
- 216 önce: plandaki "Şimdi" sütunuyla aynı. Stok: Astar −170, Deri KS 1, Deri VY −60, Fort D −0.1, Fort E −0.08, Jut −0.2,
  Sünger 4 −0.04, Sünger 8 −0.1, Takviye −0.4448 (Deri KS dışında fiş öncesi 0). Cari 0 / 0. Bağ 3 / 0.
- Uygulama: kullanıcı ekrandan "Teslimi geri al" (fiş iptal 2026-12-11 19:45:23 UTC).
- 216 sonra — beklenenin TAMAMI tuttu, sapma yok:
  - FİŞ İPTAL · 12 / 12 iptal · sunucu kaydı VAR · üretim fişleri 0 / 1.
  - İZ kes 0 / 9 · iptal izi 9 · iptal artış toplamı −352.9648.
  - REZERVASYON 28 · tüketilen 0 · tüketimi olan 0; 9 satırda kalan = miktar.
  - STOK her varyantta önce ölçümündeki "beklenen"e eşit (8'i 0, Deri KS 131); geçerli net etki 0.
  - ATAMA Kesim verildi evet · teslim alındı hayır. CARİ 0 / 0. ÜRETİM / SİPARİŞ değişmedi. BAĞ 0 / 0.
  - Takviye yuvarlaması: rezervasyon 0.445 tutuyordu, iz 0.4448; geri almada 0.000'a indi (kalıntı yok).
- Bu, canlı geri almanın (210 iz tersine) ilk ölçümüdür. 210 kapanışındaki "sınanmadı" maddesi kullanıcı kararı olmadan değiştirilmedi.
- Durum: B / C / D uygulanmadı, her biri ayrı onay bekliyor.

### Deneme kapanışı — B: DURDU (11 Aralık 2026, kullanıcı onayı yalnız B için)

- Başlangıç: A sonrası 216 (arada başka işlem yok — kullanıcı).
- B sonrası 216: atama sayısı 1 (atama-mxjds438-gj1o, verildi evet, teslim alındı hayır) — BEKLENEN 0. Diğer bütün bölümler A sonrası ile
  birebir aynı (fiş, iz, rezervasyon, stok, cari, sipariş, bağ değişmedi).
- 196 `is_verme_iptal` başarıda atama satırını siler; satır duruyor → iptal sunucuda gerçekleşmedi (reddedildi, ulaşmadı ya da uygulanmadı).
  Veri bozulması yok. Kural gereği DURULDU: tekrar denenmedi, C / D'ye geçilmedi. Ekran iletisi bekleniyor.
- Sonraki 216 (kullanıcı, açıklamasız): atama sayısı 0; diğer bütün bölümler A sonrası ile birebir aynı. B'nin beklenen son durumu oluştu.
  Önceki ölçümde atamanın neden durduğu (ölçüm işlemden önce mi alındı / iptal ikinci basışla mı oldu / ileti) BİLİNMİYOR — kullanıcıdan
  açıklama bekleniyor; açıklama gelmeden sıra kanıtlanmış sayılmaz. C / D uygulanmadı.
- Kullanıcı açıklaması: "atama 1" gösteren ölçüm İŞLEMDEN ÖNCE alınmıştı (ölçüm sırası hatası). B tek basışta, beklenen gibi uygulandı:
  atama 0, başka hiçbir bölüm değişmedi. B KAPANDI. C / D uygulanmadı, ayrı onay bekliyor.

### Deneme kapanışı — C uygulandı (11 Aralık 2026, kullanıcı onayı yalnız C için)

Kullanıcı: "Üretim 10009'u 'Üretimi sil' ile kaldırmayı; bağlı 28 rezervasyonun silinmesini ve SAT-1020'nin kalemlerindeki üretim bağlarının
boşaltılmasını onaylıyorum. İptal fiş ve izler korunmalı; stok ve cari değişmemeli. … D adımı dahil değil."
- 216 sonra — beklenenin TAMAMI tuttu: üretim YOK (silinmiş) · atama 0 · fiş İPTAL 12 / 12, sunucu kaydı VAR, 0 / 1 (korundu) · iz 0 / 9 · 9,
  −352.9648 (korundu) · rezervasyon 0 · 0 · 0 · stok değişmedi (8 malzeme 0, Deri KS 131) · cari 0 / 0 · SAT-1020 Bekliyor, 5 kalem,
  planlama bağı dolu 0, 8 · bağ 0 / 0 / 0.
- Durum: A, B, C KAPANDI. D (SAT-1020) uygulanmadı, ayrı onay bekliyor.

### Deneme kapanışı — D uygulandı, DENEME KAPANDI (11 Aralık 2026, kullanıcı onayı: pencere SİLME önerirse)

- Ekran iletisi: "SAT-1020 silindi — Tanımlar > Çöp Kutusu'ndan geri alınabilir" (088: fiş girişi yok → SİLME yolu).
- 216 sonra — beklenenin TAMAMI tuttu: sipariş YOK (kalem 0) · üretim YOK · atama 0 · rezervasyon 0 · fiş ÜRT-261211002 İPTAL 12 / 12,
  sunucu kaydı VAR (korundu) · iz 0 / 9 · 9, −352.9648 (korundu) · stok değişmedi (8 malzeme 0, Deri KS 131) · cari 0 / 0 · bağ 0 / 0 / 0.
- KALAN İZ (bilerek): iptal fiş ÜRT-261211002 + 12 iptal satırı, rez_sunucu_fis kaydı, 18 rez_tuketim_iz satırı (9 kes geri alınmış + 9 iptal),
  Çöp Kutusu'nda SAT-1020 kaydı. "Test Müşterisi" carisi bu kapanışın kapsamında değildi (dokunulmadı, ölçülmedi).
- Sonuç: deneme siparişi olağan geri alma yoluyla A → B → C → D sırasıyla, her adım ayrı onayla ve 216 önce / sonra ölçümüyle kapandı;
  hiçbir adımda veri sapması olmadı (B'deki "atama 1" ölçümü işlemden önce alınmıştı). A, 210'un canlı geri almasının (iz tersine,
  tek fişli iadeli teslim) ilk ölçümüdür. 210 kapanışındaki "sınanmadı" ifadesi kullanıcı kararı olmadan değiştirilmedi; eşzamanlılık
  sınanmadı; genel stok denetimi TAMAMLANMADI.

## 210 kapsamı — güncelleme (11 Aralık 2026, kullanıcı kararı)

Kullanıcı: "210'un siparişe bağlı, tek fişli ve iadeli teslim hesabı ile canlı geri alması doğrulandı. Canlı eşzamanlılık bu ölçümde sınanmadı."
- **DOĞRULANDI (canlı):** siparişe bağlı, tek fişli, iadeli teslimde 210 hesabı (renk / ölçü ayrımı, iade düşümü, rezervasyon miktarında üst
  sınır) VE aynı teslimin canlı geri alması (ÜRT-261211002: 9 kes izi tersine, 9 iptal izi, 28 rezervasyonda tüketilen 0, stok fiş öncesine).
  Kanıt: 215 önce / sonra, 214, 216 deneme kapanışı A.
- **SINANMADI:** canlı eşzamanlılık (iki cihaz, yarış). Çok fişli teslim ve siparişsiz teslim bu ölçümün kapsamı dışında kaldı (kullanıcının
  ifadesi "tek fişli", "siparişe bağlı" ile sınırlı).
- Genel stok denetimi TAMAMLANMADI; açık işler değişmedi (eksi stok engeli, alış rezervasyonu, ustada kalan malzeme, R2b, üretimsiz kilit sırası).
