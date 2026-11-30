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
