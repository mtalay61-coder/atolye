# Yeni kayıtlarda ad düzeni — gerçek kapsam (1.744.81, 30 Kasım 2026)

Karar: BÜTÜN yeni ad alanları; kısaltma listesi sabit + Tanımlar'dan eklenebilir. Var olan kayıtlar değişmez. Bu belge neyin YAPILDIĞINI ve
neyin EKSİK olduğunu ayırır; eksikler tamamlanmış kapsam gibi sunulmaz.

## Korunan içerik — ifade düzeltmesi
Önceki raporda "e-posta ve adresler değişmez" denmişti; doğrusu: **ad metninin içindeki e-posta (`@`) ve URL (`://`, `www.`) parçaları
değişmez.** Normal adres metnini (cadde, mahalle…) ad düzeninin dışında tutmak AYRICA KARARLAŞTIRILMADI. Bugünkü durum: adres ayrı bir alan,
ad alanı değil — düzenlenmiyor (ekranda sınanıyor: cari adresi "ATATÜRK CAD. NO:5 İSTANBUL" aynen kalmalı — `ekran-ad-duzen` 4b; sonuç raporda). Bir ADIN içinde adres yazılırsa
("ATATÜRK CAD. MAĞAZASI") kelimeleri düzenlenir. (Kod yorumu ve 1.744.81 sürüm notundaki "adresler" ifadesi sonraki düzeltmede "e-posta ve
web adresi (URL)" olarak düzeltilecek.)

Kod, barkod, stok numarası, e-posta, parola alanları ad alanı değildir; ad düzeni onlara dokunmaz. Ekranda SINANAN (`ekran-ad-duzen` 1c, 1d, 4b; sonuç raporda): ürün stok kodu
("dmd-02 AbC"), stok numarası ve ondan kurulan barkod, cari barkod kodu, e-posta, e-fatura etiketi (URN), adres metni (`ekran-ad-duzen`).

## 1 · Alanı terk edince düzeltme — YALNIZ 12 FORMDA (tamamlanmış kapsam DEĞİL)
(Önceki raporda "13 form" denmişti — yanlış sayım; işaret sayısı 12: Tanımlar 8, ürün 1, cari 1, cari tipi 1, kalıp 1.)
`data-ad-alani` işaretli (terk edince düzeltilmiş hâl görünür):
1. Stok › Ürün Ekle — ürün adı (152)
2. Cari › Cari Ekle — ünvan / ad soyad (260; personel dahil)
3. Cari tipi — yeni tip adı, liste formu (200:1295)
4. Kapasite — yeni kalıp adı (273)
5. Tanımlar — yeni hammadde rengi (130)
6. Tanımlar — yeni beden grubu adı (130)
7. Tanımlar — yeni mamul tipi (130)
8. Tanımlar — yeni hammadde tipi (130)
9. Tanımlar — yeni fire sebebi (130)
10. Tanımlar — yeni fiyat grubu (130)
11. Tanımlar — yeni özel kod alanı (130)
12. Tanımlar — yeni proses (130)

İşaretSİZ yeni kayıt ad kutuları (terk edince görünür düzeltme YOK; kaydedilen değer aşağıdaki §2'ye bağlı):
- Tanımlar › yeni kullanıcı "Ad Soyad" (130:2336) · yeni bölüm (130:2112) · yeni ara proses (130:2004)
- Cari tipi — kart içi yeni tip adı (200:1241)
- Kapasite — yeni makine (273:158)
- Modelhane — yeni model adı (390:222)
- Gelir / gider — yeni gider grubu (396:170) · yeni gider kartı (396:203)
- Fiyat listesi — yeni fiyat listesi / grup adı (157:573)
- Ürün kartı — özel kod / fiyat grubu adı (160:7183)
- Site ürün grupları — yeni grup (268:223, 268:304)
- Kasa / banka — yeni hesap adı (hesap ekleme formu, 205 `onHesapEkle`)
- Rapor tanımı adı (245:559)
- Renk ekleme (ürün kartı "Renk Ekle" listesinden yeni renk; serbest yazım — `AramaliMetin`)

## 2 · Kaydedilen değer — kayıt geçidi (tüm kapsamda çalışmalı; EKSİKLER VAR)
Çalışan geçitler (yalnız yeni kimlikler): `saveStok` (ürün adı), `saveCariler` (ünvan; liste ve fonksiyon yolu), `saveTanimlar` (Tanımlar'daki
`id` + `ad` taşıyan üst düzey her liste; `bedenler` hariç), `saveModeller` (model adı), `saveMuhasebe` (kasa / banka hesap adları).

**EKSİK — yeni kayıt adı düzelmeden kaydediliyor (koddan tespit; sonraki düzeltmede kapatılacak ve ekranda sınanacak):**
- Site ürün grupları: `onSiteGruplariKaydet` → `tanimlarKodluYaz` (100:3161) `saveTanimlar`'dan GEÇMİYOR.
- Makine ve kalıp adları: Tanımlar içinde İÇ İÇE nesnede (kapasite: `makineler`, `kaliplar`); geçit yalnız üst düzey listelere bakıyor.
- Gider grupları: öğeler `id` yerine `key` taşıyor; geçit tanımıyor.
- Diğer `tanimlarKodluYaz` çağıranları ve iç içe listeler ayrıca taranacak (bu liste koddan çıkarıldı; ekranda henüz sınanmadı).

## 3 · 1.744.85 — YALNIZ KULLANICININ YAZDIĞI AD (kullanıcı kararı a, 30 Kasım)
1.744.81'in kayıt geçidi uygulamanın kendi açtığı kartları da düzeltiyordu ("Kesim işçiliği" → "Kesim İşçiliği", "Satış gelirleri",
"Alışlar (mal ve hammadde)" → "… (Mal Ve Hammadde)"); 1.744.81 / 1.744.83 takımlarında 4 senaryo FARKLI + `kesimhane` HATALI (kart tam adla
aranıyordu). Karar: otomatik kart adları DEĞİŞMEZ; kullanıcının yeni girdiği adlarda her kelime büyük; "ve", "ile" de "Ve", "İle"; kısaltma
ve kod istisnaları aynen.
Uygulama (013): GİRDİ KAYDI — kullanıcının metin kutusuna (input / textarea, parola hariç) yazdığı ya da `kullaniciAdSor` (prompt) ile verdiği
değerler bellekte tutulur; geçit yeni kaydın adını yalnız bu değerlerden biriyse düzeltir. Bütün geçitler (stok, cari, tanımlar, modeller,
muhasebe); ad soran 4 prompt `kullaniciAdSor`'a geçti.
Sınır: kayıt bellekte ve sekmeye özgü — kullanıcı adı yazıp kaydetmeden sayfayı yenilerse girdi kaybolur (kaydedilen değer de yoktur,
sorun değil). Başka cihazdan gelen kayıt bu cihazın geçidinden geçmez (o cihazın kendi geçidinden geçmiştir).

## 4 · Sayım düzeltmesi
Önceki raporlarda "1.744.81: 275 = 267 AYNI + 7 FARKLI" ve "1.744.83: 275 = 270 AYNI + 4 FARKLI" yazıldı — İKİSİ DE EKSİK: her iki koşuda
`kesimhane` HATALI (çıkış 1, "Kesimhane işçiliği" kartı tam adla bulunamadı, 30 sn zaman aşımı). Doğrusu: 275 = 267 + 7 + 1 HATALI ve
275 = 270 + 4 + 1 HATALI. Sayım betiği artık AYNI + FARKLI + HATALI + diğer'i ayrı sayar ve AYNI dışındaki her satırı listeler.

## 5 · 1.744.87 — KAYIT KAYNAĞI (1 Aralık; 1.744.85'in girdi kaydının YERİNE)
Kullanıcı: "Ad düzenini bellekte tutulan metin eşleşmesine bağlama. Kullanıcının oluşturduğu kayıt ile sistemin oluşturduğu kaydı açıkça ayır.
Kullanıcı kaydı, sayfa yenilense veya başka kayıt yolundan gönderilse de kaydetme anında düzenlensin. Sistem adları korunsun."
- Kayıt kalıcı `kayitKaynagi` alanını taşır: `"kullanici"` (013 `kullaniciKaydi` — ad OLUŞTURMA ANINDA düzelir) ya da `"sistem"` (013
  `sistemKaydi` — ada dokunulmaz). Kayıt geçidi yeni kayıtlardan yalnız `"kullanici"` olanı yeniden düzeltir (ikinci savunma). Bellekte metin
  tutulmaz; ad kayda düzeltilmiş girdiği için geçitsiz yazma yolu, bekleyen kayıt defteri, yenileme sonrası kayıt fark etmez.
- İşaret kullanıcı tarafında (gözden kaçan yol en kötü adı düzeltmez; sistem adını asla bozmaz).

**Kullanıcı kaydı (ad oluşturma anında düzelir):** ürün (Ürün Ekle, hızlı hammadde) · cari (Cari Ekle — personel dahil, hızlı cari / yeni
tedarikçi) · Tanımlar: fire sebebi, hammadde rengi (Tanımlar formu), birim (elle yazılan), malzeme tipi ve mamul tipi (Tanımlar + ürün formundaki
hızlı ekleme; dönen ad ürüne yazılır), proses, ara proses, fiyat grubu (Tanımlar + fiyat listesi), bölüm, kullanıcı, özel kod alanı (Tanımlar +
ürün kartı), asorti (Tanımlar), beden grubu (ad yazıldıysa), reçete şablonu (Tanımlar, ürün kartı, modelhane) · sipariş sezonu · ürün kartı renk
fiyat grubu · kasa / banka hesabı · yeni rapor · kapasite makine / kalıp (iç içe liste) · model (form + resimden) · gider kartı · gider grubu
(anahtarla bağlı) · site grubu (×2).
**Sistem kaydı (ad korunur):** bölüm / proses işçilik kartları, Üretim hammadde gideri, Stok giriş / çıkış, Satış gelirleri, Alışlar, hazır
gider kartı seti, önerilen birimler, otomatik renk fiyat grupları, adsız beden grubu ("36-40").
**Kapsam dışı (ad yazıldığı gibi kalır — gerekçe):**
- Ürün / reçete / sipariş formlarındaki hızlı RENK ekleme ve hızlı ASORTİ oluşturma: çağıran yazılan adı aynı anda ürüne / varyanta bağlıyor,
  işlev ad döndürmüyor; kayıt düzeltilip bağ ham adla kalsaydı renk / asorti adla bulunamazdı. Düzeltmek için çağıranların değişmesi gerekir.
- Cari tipi: öğeler kimliksiz, carilere adla bağlı (aynı neden).
- Genel gider kalemi: adı seçilen gider kartından kopyalanır (sistem kartıysa sistem adı korunmalı).
- İçe aktarma (Excel / yedek): kaynağı yok → geçit dokunmaz.
- Var olan kayıtların adları (toplu dönüştürme yok — önceki karar).
Sınama: `birim-ad-duzen` (kaynak, sistem, geçit, JSON'dan geri okuma); `ekran-ad-duzen` 15/15 (proses + aynı anda açılan sistem kartı,
geçitsiz gider grubu, yeni sayfada kaynak / adlar ve yeni cari).
