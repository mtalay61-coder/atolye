// BANKALAR VE IBAN'DAN BANKA BULMA
//
// "Bankaları otomatik çekelim" — çevrimdışı çalışan bir uygulamada dışarıdan liste çekmek
// güvenilir değil (uygulama internetsiz de çalışıyor, bulut yalnızca eşitleme için). Bunun yerine
// iki şey yapılıyor:
//   1. Bankalar HAZIR LİSTE olarak geliyor; elle yazmak yerine seçiliyor.
//   2. IBAN yazılırsa banka OTOMATİK bulunuyor — Türkiye IBAN'ının içinde banka kodu var.
//
// Türkiye IBAN yapısı: TR + 2 kontrol + 5 banka kodu + 1 rezerv + 16 hesap = 26 karakter.
// 5 haneli banka kodu, bankanın 4 haneli EFT kodunun başına "0" eklenmiş hâlidir
// (Ziraat EFT 0010 → IBAN 00010).
//
// KOD DOĞRULUĞU: aşağıdaki EFT kodları yaygın kullanılan bankalar için yazıldı. Bir kod yanlışsa
// sonuç yalnızca "banka otomatik seçilmedi" olur — alan elle değiştirilebilir kalıyor, IBAN'dan
// gelen tahmin ASLA kullanıcının seçimini ezmiyor. Listede olmayan banka da elle yazılabilir.
const BANKALAR = [
  { ad: "Ziraat Bankası", kod: "0010" },
  { ad: "Halkbank", kod: "0012" },
  { ad: "Vakıfbank", kod: "0015" },
  { ad: "Türkiye Sınai Kalkınma Bankası", kod: "0014" },
  { ad: "TEB", kod: "0032" },
  { ad: "Akbank", kod: "0046" },
  { ad: "Şekerbank", kod: "0059" },
  { ad: "Garanti BBVA", kod: "0062" },
  { ad: "İş Bankası", kod: "0064" },
  { ad: "Yapı Kredi", kod: "0067" },
  { ad: "ING", kod: "0099" },
  { ad: "Fibabanka", kod: "0103" },
  { ad: "QNB Finansbank", kod: "0111" },
  { ad: "HSBC", kod: "0123" },
  { ad: "Denizbank", kod: "0134" },
  { ad: "Anadolubank", kod: "0135" },
  { ad: "Aktif Bank", kod: "0143" },
  { ad: "Odeabank", kod: "0146" },
  { ad: "Albaraka Türk", kod: "0203" },
  { ad: "Kuveyt Türk", kod: "0205" },
  { ad: "Türkiye Finans", kod: "0206" },
  { ad: "Ziraat Katılım", kod: "0209" },
  { ad: "Vakıf Katılım", kod: "0210" },
  { ad: "Emlak Katılım", kod: "0211" },
];

// IBAN'dan banka adı. Bulamazsa "" döner — yanlış tahmin yazmaktansa boş bırakmak yeğdir.
function ibandanBanka(iban) {
  const temiz = String(iban || "").replace(/\s+/g, "").toUpperCase();
  if (!/^TR\d{7}/.test(temiz)) return "";
  const kod5 = temiz.slice(4, 9);
  const banka = BANKALAR.find((b) => `0${b.kod}` === kod5);
  return banka ? banka.ad : "";
}

// DAHA ÖNCE GİRİLEN ŞUBELER. Türkiye'de on binlerce şube var; hazır liste taşımak hem devasa hem
// hızla eskiyor. Bunun yerine kullanıcının KENDİ girdikleri öğreniliyor: aynı bankaya ikinci çeki
// girerken şube artık listeden seçiliyor.
function bilinenSubeler(cekKayitlari, banka) {
  const cikan = [];
  (cekKayitlari || []).forEach((c) => {
    if (!c || !c.sube) return;
    if (banka && c.banka !== banka) return;
    if (!cikan.includes(c.sube)) cikan.push(c.sube);
  });
  return cikan.sort((a, b) => a.localeCompare(b, "tr"));
}

// Sterlin KALDIRILDI (kullanıcı, 9 Eylül: "bu birim hiç kullanılmaz"). Muhasebe tarafında zaten
// karşılığı yoktu (`MUHASEBE_PARA_BIRIMLERI`) — yani seçilebilir ama hiçbir hesaba giremeyen bir
// seçenekti. Listede durması, bir gün seçilip sessizce yanlış sonuç üretmesi demekti.
const PARA_BIRIMLERI = ["₺", "$", "€"];
const BIRIMLER = ["adet", "çift", "metre", "kg", "litre", "paket"];

// Birim seçeneklerini üretir.
//
// ÖNCEKİ DAVRANIŞ TUZAKLIYDI: "liste boşsa varsayılanları kullan, doluysa yalnızca listeyi kullan".
// Kullanıcı Tanımlar'a TEK bir birim (ör. "Desi") eklediği anda liste boş olmaktan çıkıyor,
// varsayılanlar devreden kalkıyor ve mevcut ürünlerin birimi ("çift") seçeneklerde bulunamıyordu.
// Tarayıcı bu durumda listenin İLK öğesini gösteriyor — kullanıcı ürünün birimini yanlış biliyor,
// kaydete bastığında da gerçekten değişiyordu.
//
// Artık kullanımda olan birim her zaman seçenekler arasında: veri, listeye uymadığı için
// sessizce bozulmaz.
function birimSecenekleri(tanimliListe, kullanimdaki) {
  const liste = (tanimliListe && tanimliListe.length > 0)
    ? tanimliListe.map((b) => b.ad)
    : BIRIMLER.slice();
  if (kullanimdaki && !liste.includes(kullanimdaki)) return [kullanimdaki, ...liste];
  return liste;
}
const ASAMA_RENK = {
  "Planlandı": "var(--erp-text-3)",
  "Kesim": "#C97B3D",
  "Dikim": "var(--erp-warn)",
  "Montaj": "var(--erp-brown)",
  "Kalite Kontrol": "#6B7A5A",
  "Tamamlandı": "var(--erp-primary)",
};
const KAYNAK_RENK = { "Üretim": "var(--erp-primary)", "Satınalma": "var(--erp-brown)", "Satış": "var(--erp-info)", "Manuel": "var(--erp-purple)" };

// =============================================================================================
// PROSES RENKLERİ
//
// Reçetede prosesler alt alta dizildiğinde birinin nerede bitip diğerinin nerede başladığı ancak
// küçük "Proses: X" yazısı okunarak anlaşılıyordu. Her prosese kendi rengini vermek, grubu
// okumadan ayırt edilebilir kılar.
//
// Renkler ELLE TANIMLANMAZ, proses adından türetilir: aynı ad her zaman aynı rengi alır (farklı
// oturum ve cihazlarda da), yeni bir proses eklendiğinde kimsenin renk seçmesi gerekmez.
// Palet uygulamanın sıcak toprak tonlarından seçilidir — rastgele HSL üretmek paletin dışına çıkan,
// birbirine karışan ve okunaksız renkler doğururdu.
const PROSES_PALETI = [
  "var(--erp-brown)", // taba
  "var(--erp-primary)", // zeytin
  "var(--erp-info)", // çini mavisi
  "#9C3D3D", // kiremit
  "var(--erp-purple)", // mürdüm
  "#B8860B", // hardal
  "#2F6B4F", // çam
  "var(--erp-warn)", // kavuniçi
  "#5A6B7A", // kurşun
  "#7A5A6B", // gül kurusu
];

// `sira` verilirse renk PROSES SIRASINDAN seçilir; verilmezse addan türetilir.
//
// Sıra tercih edilir çünkü addan türetme ÇAKIŞABİLİR: "Kalfa" ve "Kalite Kontrol" aynı sağlama
// değerine düşüp aynı rengi alıyordu — üstelik bunlar birbirini takip eden prosesler, yani
// çakışmanın en görünür olduğu yer. Sıra kullanıldığında ilk 10 proses garantili farklı renk alır.
// Sıra bilinmediğinde (ör. serbest yazılmış bir proses adı) ada geri dönülür.
// =============================================================================================
// HAREKET KAYNAĞI RENKLERİ (satır boyama)
//
// Uygulama, stok hareketlerini kaynağına göre zaten renklendiriyor (KAYNAK_RENK): Üretim zeytin,
// Satınalma taba, Satış çini mavisi, Manuel mürdüm. Bu renkler modüller arasında tutarlı ve
// kullanıcı onları okumadan tanıyor.
//
// Hammadde çıkış satırlarını da AYNI dile bağlar: kenarlık kaynağın renginde, zemin aynı rengin
// şeffaf tonu. Böylece bir üretim çıkışı, stok ekstresindeki üretim hareketiyle aynı görünür.
// =============================================================================================
// ONDALIK BİRİKME HATASI
//
// İkili kayan noktalı sayılarda 0.1 gibi değerler tam saklanamaz. 0,1'lik tüketimler arka arkaya
// çıkarıldığında minik hatalar birikir ve stok "0" yerine -3.5527136788005009e-15 gibi görünür.
// Giriş +15,2 · Çıkış −15,2 · Net 0 olmasına rağmen toplamın sıfır çıkmamasının sebebi budur.
//
// Çözüm: stok miktarı DEĞİŞTİĞİ HER YERDE yuvarlanır. Görüntülemede yuvarlamak yetmez — hata
// kayıtlı veride kalır, sonraki hesaplara taşınır ve "eksi stok" korumaları yanlış tetiklenir.
// 6 basamak, atölyede kullanılan en küçük ölçüden (0,001) fazlasıyla hassas.
// Ürün başına saklanan hareket sayısı. Sınır, depolama boyutunu kontrol altında tutmak için var
// (bkz. DEPO_SINIRI) ama fazla dardı: 200 hareketi aşan bir üründe en eskiler sessizce düşüyor ve
// defter neti kalıcı olarak bakiyeden ayrışıyordu — denetim ekranı bunu "fark" olarak gösterir ama
// sebebi geri getirilemez. 1000, birkaç yıllık hareketi taşır ve tipik bir üründe ~150 KB tutar.
// =============================================================================================
// SÜRÜM
//
// Her paket bir sürüm numarasıyla çıkar. Amaç, "hangi dosyadaydık" sorusunu ortadan kaldırmak:
// bir hata bildirildiğinde hangi sürümde olduğu bilinmezse, düzeltilmiş bir hatayı yeniden
// aramakla vakit kaybedilir.
//
// Numaralama:  BÜYÜK.KÜÇÜK.YAMA
//   BÜYÜK — veri yapısı değişti, göç gerekiyor
//   KÜÇÜK — yeni özellik eklendi
//   YAMA  — hata düzeltmesi, görsel değişiklik
// SEZONLAR — üç yerde ayrı ayrı yazılıydı (ürün formu, stok süzgeci) ve özel kod kapsamı
// dördüncüsü olacaktı. Ayrı listeler zamanla ayrışır: birine eklenen sezon diğerinde çıkmaz ve
// o sezona atanmış kayıt hiçbir süzgeçte görünmez.
// "Belirtilmemiş" listede YOK: o bir değer değil, değerin yokluğu (`sezon: ""`).
// SEKME ADLARI — üst şeritteki açık sayfa sekmeleri buradan adlandırılıyor. Sol menüdeki liste
// ile aynı anahtarları kullanıyor; ayrı yazılsalardı biri yeniden adlandırıldığında şeritte eski
// ad kalırdı.
// GEZİNME ZEMİNİ — DÜZ RENK DEĞİL, HAFİF KUBBE.
//
// Kullanıcı (7 Eylül): "Arka zemine efekt yapsak, renk çok düz duruyor. Şeridin ortası koyu,
// kenarlar daha açık, gölgeli veya oval gibi."
//
// Tek renkli geniş bir şerit gözde düz bir levha gibi duruyor; hafif bir eliptik geçiş yüzeye
// derinlik veriyor. Ortası bir tık koyu, kenarlara doğru açılıyor.
//
// BELİRGİNLİK ARTIRILDI (kullanıcı, 7 Eylül: "daha belirgin olsun efektler, gerekirse rengi
// koyulaştır"). İlk deneme ~%5 parlaklık farkındaydı ve ekranda neredeyse fark edilmiyordu.
// Şimdi #C6D9C0 → #E0EBDC → #F4F8F3, yani üç adımda ~%18.
//
// SINIRI METİN KONTRASTI ÇİZİYOR, zevk değil. En KOYU zemin noktasında ölçülen oranlar:
//   ana metin  #2C4029 → 7,52  (WCAG AAA eşiği 7:1)
//   seçili öge #BCD3B5 üstünde → 7,01
//   soluk metin ve pasif sekme → 5,0 üstü (AA eşiği 4,5)
//
// Ortası daha da koyulaştırılsaydı yazı, zeminin neresine denk geldiğine göre okunur/okunmaz hâle
// gelirdi — bir gradyanın yapabileceği en kötü şey bu.
//
// GRADYAN KOYULAŞINCA SOLUK TONLAR SIKIŞTI: ilk denemede soluk metin 3,46'ya düştü (AA altı) ve
// ölçüm bunu gösterdi. Soluk metin ve pasif sekme rengi de birlikte koyulaştırıldı — bir rengi
// değiştirmek, ONUN ÜZERİNDEKİ her şeyi yeniden ölçmeyi gerektiriyor.
//
// İKİ SABİT, YÜZEYİN YÖNÜNE GÖRE ADLANDIRILDI (elipsin şekline göre değil — karıştırması kolay):
//
//   _YATAY  → geniş ve alçak yüzeyler (üst şerit, mobil alt çubuk). Geçiş SOLDAN SAĞA olmalı,
//             bu yüzden elips DAR ve UZUN: `75% 180%`. Yüksekliğin %180 olması, elipsin şeridi
//             dikeyde tamamen aşması içindir — yoksa 40 piksellik şeritte üst ve alt kenarda
//             istenmeyen bir halka görünürdü.
//
//   _DIKEY  → dar ve uzun yüzeyler (sol menü). Geçiş YUKARIDAN AŞAĞIYA olmalı, bu yüzden elips
//             GENİŞ ve KISA: `180% 65%`.
//
// İkisine aynı gradyanı vermek menüde ortası koyu bir bant değil, üstü ve altı sönük bir sütun
// üretir — ilk denemede tam olarak bu oldu.
// İÇERİK ZEMİNİ — KREM VİNYET (kullanıcı, 7 Eylül: "krem rengi gibi olan yerde kenar yakın
// tonlarda ve efektli olsun").
//
// Gezinme yüzeyleri efekt alınca krem içerik alanı yanlarında düz kaldı.
//
// GEZİNMENİN TERSİ: burada ORTASI AÇIK, KENARLAR koyu (vinyet). Sebep okunurluk:
//
//   Şerit ve menü dar yüzeyler, üzerlerindeki yazı hep aynı bölgede. İçerik alanı ise sayfanın
//   en büyük yüzeyi ve METİN ORTASINDA okunuyor — kenarlar sayfa marjı. Kubbeyi düz koysaydık
//   (ortası koyu) en çok okunan bölge en koyu yer olurdu.
//
// ÖLÇÜM BU KARARI ZORLADI: soluk metin (#7A6A50) eski düz krem zeminde 4,32 — AA eşiği 4,5'in
// hemen altında. Kubbe (ortası koyu) onu 3,88'e düşürüyordu. Vinyetle merkez AÇILDIĞI için
// oradaki oran ÇIKIYOR — yeşile çekilmiş tonlarda merkezde 4,71, yani artık eşiğin ÜSTÜNDE.
// Kenarda 3,91'e iniyor ama orada metin yok.
//
// (Soluk metin renginin zaten sınırda olması ayrı bir iş — bu gradyanın yarattığı bir sorun değil,
// onun ortaya çıkardığı eski bir durum. Notta açık madde.)
//
// Belirginlik merkez/kenar oranı ~%28: gezinmedeki %18'den fazla, çünkü geçiş çok daha geniş bir
// alana yayılıyor ve aynı sertlik burada daha yumuşak görünüyor.
// TON YEŞİLE ÇEKİLDİ (kullanıcı, 7 Eylül: "ortadaki renk paletin dışında kalmış, tonun
// yeşillenmesi gerekli"). Gezinme yüzeyleri yeşile dönünce içerik zemini sıcak kremde kaldı ve
// ekranın ORTASI paletin dışına düştü — en büyük yüzey olduğu için de en çok göze çarpan uyumsuzluk.
//
// Krem tamamen atılmadı, yeşile ÇEKİLDİ: hâlâ bej karakterinde ama menü zeminiyle (#EDF2EC) aynı
// ailede. Ölçüm: ikisi arasındaki parlaklık farkı %4 — yan yana durduklarında aynı yüzeyin iki
// tonu gibi okunuyor, iki ayrı renk gibi değil.
//
// KARTLAR SICAK KREM KALDI (#FBF6EC) ve bu bilinçli: zemin yeşile kayınca kartlar ondan %10
// ayrışıyor, yani içerik kutuları zeminden daha net ayırt ediliyor. Zemin de kart da aynı tona
// gitseydi sayfa tek düze bir yüzeye dönerdi.
const ZEMIN_EFEKT_KREM = "radial-gradient(ellipse 100% 85% at 50% 40%, #F1F4E8 0%, #E9EEDD 55%, #D9E2C9 100%)";

const ZEMIN_EFEKT_YATAY = "radial-gradient(ellipse 75% 180% at 50% 50%, #C6D9C0 0%, #E0EBDC 55%, #F4F8F3 100%)";
const ZEMIN_EFEKT_DIKEY = "radial-gradient(ellipse 180% 65% at 50% 50%, #C6D9C0 0%, #E0EBDC 55%, #F4F8F3 100%)";

// MODÜL RENKLERİ — menü, üst şerit, anasayfa kartları ve pencere başlıkları AYNI tablodan okuyor.
// Uygulama bileşeninin içinde tanımlıydı; anasayfa kartları (110-navigasyon) göremiyordu ve orada
// her kutu aynı kahverengiydi. Aynı modülün iki ekranda iki farklı renkte görünmemesi için tek yer.
const MODUL_RENK = {
  anasayfa: "var(--erp-orange)",   // tape-orange — genel/nötr
  tanimlar: "#6B7A8F",   // terzi tebeşiri mavi-gri
  stok: "var(--erp-brown)",       // saddle — deri
  fiyatlistesi: "#B8860B",   // fiyat etiketi sarısı
  mamulstok: "var(--erp-primary)", // mamul — atölye yeşili (stok kategorisi rengiyle aynı)
  stk2: "var(--erp-brown)",   // yeni stok modeli (yalnız yerel) — Stok ile aynı aile
  uretim: "var(--erp-primary)",     // atölye yeşili
  cari: "var(--erp-info)",       // defter mavisi
  siparis: "#9C3D3D",    // mühür/fiş bordosu — SATIŞ tarafı
  satinalma: "var(--erp-brown)",  // saddle — alış tarafı, stok/hammadde ile aynı dil
  teklif: "#9C3D3D",     // satış tarafının rengi — teklif satışın öncüsü
  depo: "#5A6B4E",
  sevkiyat: "#5A6B4E",
  alissatis: "var(--erp-info)",       // depo yeşili — stoğa yakın ama ondan ayrı bir bakış
  fisler: "var(--erp-purple)",     // damga moru
  muhasebe: "#2F6B4F",
  cekler: "#2F6B4F",
  odemetahsilat: "#2F6B4F",
  odemerapor: "#2F6B4F",
  bankaexcel: "#2F6B4F",
  mutabakat: "#2F6B4F",   // Ödeme & Tahsilat (v1.645.8) — kasa/banka/çek ile aynı defter yeşili
  finansrapor: "#2F6B4F",     // Kasa & Banka'dan ayrıldı; aynı hesap defteri yeşili   // hesap defteri koyu yeşili
  planlama: "#B8860B",
  gorevler: "var(--erp-purple)",  // görev moru — iş akışına ait, modüllerin hiçbirinin rengiyle çakışmıyor   // pusula/plan sarısı-kahvesi
  gunluk: "#7A5C8A",     // mürekkep moru — defter/kayıt dili
};

const SEKME_BILGISI = {
  anasayfa: { ad: "Anasayfa" },
  tanimlar: { ad: "Tanımlar" },
  stok: { ad: "Stok" },
  mamulstok: { ad: "Ürün Stok" },
  fiyatlistesi: { ad: "Fiyat Listesi" },
  uretim: { ad: "Üretim" },
  cari: { ad: "Cari" },
  siparis: { ad: "Sipariş" },
  satinalma: { ad: "Alış Siparişi" },
  teklif: { ad: "Teklif" },
  depo: { ad: "Depo" },
  paketleme: { ad: "Paketleme" },
  sevkiyat: { ad: "Sevkiyat" },
  alissatis: { ad: "Alış / Satış" },
  planlama: { ad: "Planlama" },
  fisler: { ad: "Fişler" },
  muhasebe: { ad: "Kasa & Banka" },
  cekler: { ad: "Çek & Senet" },
  odemetahsilat: { ad: "Ödeme & Tahsilat" },
  odemerapor: { ad: "Ödeme & Tahsilat Raporu" },
  bankaexcel: { ad: "Banka Excel'i" },
  mutabakat: { ad: "Cari Mutabakat" },
  finansrapor: { ad: "Finans Raporu" },
  // GELİR / GİDER ve MODELHANE sekme adı yoktu — şeritte ham anahtar ("gelirgider") görünüyordu (v1.589.0).
  gelirgider: { ad: "Gelir / Gider" },
  modelhane: { ad: "Modelhane" },
  gorevler: { ad: "Görevler" },
  gunluk: { ad: "Günlük" },
  kilavuz: { ad: "Kılavuz" },
  uretimrapor: { ad: "Üretim Raporu" },
  atolye: { ad: "Atölye" },
};

// KAYIT PENCERESİ RENGİ (v1.589.0 — kullanıcı: "sekmeler logo ile ve renkli olsun"): şeritteki kayıt
// pencereleri (ürün kartı, fiş, sipariş…) ait oldukları modülün rengini taşır; ikonlar 100-app `SEKME_IKONU`.
const PENCERE_TIP_MODULU = {
  urun: "stok", recete: "stok", maliyet: "stok", fis: "fisler", "stok-fisi": "fisler", fatura: "fisler",
  cek: "cekler", ekstre: "cari", siparis: "siparis", uretim: "uretim", "depo-satinal": "planlama", "depo-alis": "satinalma",
};
function pencereRengi(p) {
  if (p && p.tip === "siparis" && p.veri && p.veri.sahipTip === "Alış") return MODUL_RENK.satinalma;
  return MODUL_RENK[PENCERE_TIP_MODULU[(p || {}).tip]] || "var(--erp-text-2)";
}

const SEZONLAR = ["İlkbahar/Yaz", "Sonbahar/Kış", "Tüm Sezon"];

// BULUTA GİDEMEYEN KAYIT — TABLO AÇIKLAMALARI (19 Eylül).
//
// Kullanıcı: *"Buluta gönderilmeyenlere detay versin: 'bu stok' veya 'bu fiş' diye, üzerine
// tıklayınca."* Şerit yalnız tablo adını yazıyordu (`urunler (1×)`); kullanıcı için bu, hangi
// işinin havada kaldığını söylemiyor. Tablo adı VERİTABANININ dili, kullanıcının değil.
const TABLO_ACIKLAMALARI = {
  kimlik_reddi: { ad: "Varyant (renk / ölçü)", ayrinti: "Sunucunun kimlik kuralıyla reddettiği ya da kimliği belirsiz olduğu için gönderilmeyen renk / ölçü satırı." },
  urunler: { ad: "Stok kartları", ayrinti: "Ürünler, renk/beden miktarları ve stok hareketleri" },
  cariler: { ad: "Cari kartları", ayrinti: "Müşteri/tedarikçi kartları, ekstre hareketleri ve fişler" },
  siparisler: { ad: "Siparişler", ayrinti: "Alış ve satış siparişleri, kalemleri ve karşılanan miktarlar" },
  uretim: { ad: "Üretim", ayrinti: "Üretim siparişleri, proses ilerlemesi ve atamalar" },
  muhasebe: { ad: "Kasa / banka / çek", ayrinti: "Hesaplar, para hareketleri ve çekler" },
  tanimlar: { ad: "Tanımlar", ayrinti: "Renk, beden, proses, kullanıcı ve gider kartı tanımları" },
  fis_defteri: { ad: "Fiş defteri", ayrinti: "Kesilen her fişin tek kaydı — stok ve cari tarafının kaynağı" },
  modeller: { ad: "Modelhane", ayrinti: "Modeller, tasarım ve teknik çizimler" },
  gorevler: { ad: "Görevler", ayrinti: "Atanan işler ve durumları" },
  mesajlar: { ad: "Sohbet", ayrinti: "Ekip mesajları" },
  koliler: { ad: "Paketleme", ayrinti: "Koliler ve içerikleri" },
  cek_gorselleri: { ad: "Çek görselleri", ayrinti: "Çeklerin ön/arka fotoğrafları" },
  faturalar: { ad: "Faturalar", ayrinti: "E-fatura taslakları ve gönderim durumları" },
  teklifler: { ad: "Teklifler", ayrinti: "Müşteriye verilen fiyat teklifleri (teklifler.sql çalıştırılmadıysa tablo yoktur)" },
};

function tabloAciklamasi(tablo) {
  return TABLO_ACIKLAMALARI[tablo] || { ad: tablo, ayrinti: "Bu veri kümesi buluta gönderilemedi." };
}

// KULLANICI ROLLERİ (17 Eylül).
//
// Kullanıcı: *"Kullanıcı gruplarında admin her şeye yetkili, üretim kullanıcısı üretim işleriyle
// alakalı yerleri görüp işlem yapabilecek, muhasebe kullanıcısı muhasebe ile alakalı, üretim +
// muhasebe kullanıcısı, bir de panel kullanıcısı — bu sadece tek ekrandan işlem yapabilecek,
// örnek olarak üretimde barkod ekranı."*
//
// ÖNCE: yetkiler her kullanıcıya modül modül, işlem işlem elle veriliyordu (7 modül × 4 işlem =
// 28 kutu). Yeni personelde bu unutuluyor ya da yanlış işaretleniyordu; "üretimci neden sipariş
// göremiyor" gibi sorunlar buradan çıkıyordu. Artık ŞABLON seçiliyor, kutular ondan doluyor —
// ve gerekirse tek tek düzeltiliyor (şablon başlangıç, kilit değil).
//
// PANEL rolü diğerlerinden farklı: menüsü yok, tek ekrana kilitli. Atölyedeki ortak tablet/telefon
// içindir — kalfanın eline verilen cihaz yalnız barkod ekranını açsın, yanlışlıkla fiş silmesin.
const ROL_SABLONLARI = [
  {
    key: "Yönetici", ad: "Yönetici (admin)",
    aciklama: "Her şeye yetkili. Kullanıcıları ve tanımları yönetir.",
    tumYetki: true,
  },
  {
    key: "Üretim", ad: "Üretim",
    aciklama: "Üretim ve stok tarafı: iş dağıtır, teslim alır, malzeme görür. Para tarafını görmez.",
    yetkiler: {
      uretim: ["goruntuleme", "duzenleme", "kaydetme"],
      stok: ["goruntuleme", "duzenleme", "kaydetme"],
      siparis: ["goruntuleme"],
      fisler: ["goruntuleme"],
    },
  },
  {
    key: "Muhasebe", ad: "Muhasebe",
    aciklama: "Cari, kasa/banka/çek ve fişler. Üretim ekranlarını görmez.",
    yetkiler: {
      cari: ["goruntuleme", "duzenleme", "kaydetme", "silme"],
      muhasebe: ["goruntuleme", "duzenleme", "kaydetme", "silme"],
      fisler: ["goruntuleme", "duzenleme", "kaydetme"],
      siparis: ["goruntuleme"],
    },
  },
  {
    key: "Üretim + Muhasebe", ad: "Üretim + Muhasebe",
    aciklama: "İki tarafı da yapan kişi (küçük atölyede sık). Tanımlar ve kullanıcılar hariç.",
    yetkiler: {
      uretim: ["goruntuleme", "duzenleme", "kaydetme"],
      stok: ["goruntuleme", "duzenleme", "kaydetme"],
      siparis: ["goruntuleme", "duzenleme", "kaydetme"],
      cari: ["goruntuleme", "duzenleme", "kaydetme"],
      muhasebe: ["goruntuleme", "duzenleme", "kaydetme"],
      fisler: ["goruntuleme", "duzenleme", "kaydetme"],
    },
  },
  {
    key: "Panel", ad: "Panel (tek ekran)",
    aciklama: "Menü yok: yalnız seçilen ekran açılır. Atölyedeki ortak cihaz için.",
    yetkiler: { uretim: ["goruntuleme", "duzenleme", "kaydetme"] },
    panelMi: true,
  },
];

// Panel rolünün açabileceği ekranlar. Liste kısa: paneldeki kişi tek bir iş yapıyor.
const PANEL_EKRANLARI = [
  { key: "barkod", ad: "Barkod ekranı (üretim)", tab: "uretim" },
  { key: "atolye", ad: "Atölye ekranı (üretim)", tab: "uretim" },
  { key: "paketleme", ad: "Paketleme", tab: "paketleme" },
];

function rolSablonu(key) {
  return ROL_SABLONLARI.find((r) => r.key === key) || null;
}

// Şablondan yetki nesnesi üretir (modül listesi çağırandan gelir).
function rolYetkileriKur(rolKey, moduller) {
  const sablon = rolSablonu(rolKey);
  const sonuc = {};
  (moduller || []).forEach((m) => {
    const izinler = sablon && sablon.tumYetki
      ? ["goruntuleme", "duzenleme", "kaydetme", "silme"]
      : ((sablon && sablon.yetkiler && sablon.yetkiler[m]) || []);
    sonuc[m] = {
      goruntuleme: izinler.includes("goruntuleme"),
      duzenleme: izinler.includes("duzenleme"),
      kaydetme: izinler.includes("kaydetme"),
      silme: izinler.includes("silme"),
    };
  });
  return sonuc;
}

// ŞABLON + AÇIK İZİNLER (7b-1 devamı, 937): şablon yalnız MODÜL kutularını (görüntüleme/düzenleme/kaydetme/silme) kurar.
// Eskiden yetkiler baştan kurulduğu için elle atanmış ek izinler — `fiyat.cariGor/alisGor/satisGor`, Stk2 ekleri
// (`stok.<anahtar>`, `uretim.<anahtar>`), `ucret`, `hakedis` — şablon uygulanınca SESSİZCE düşüyordu. Kullanıcı kararı:
// açıkça atanmış izin sessizce kaybolmaz. Bu yüzden şablonun bilmediği her anahtar (modül dışı nesneler ve modül içindeki
// dört standart kutu dışındaki alt anahtarlar) olduğu gibi korunur; korunan AÇIK (true) izinler listelenir ki ekran
// "şunlar korundu — gerekmiyorsa ayrıca kaldırın" diyebilsin. Seçim: koru + bildir (kaldır + bildir değil) — yanlışlıkla
// şablon seçmek hiçbir izni geri dönüşsüz silmesin; daraltma ayrı, bilinçli bir tık olsun.
const ROL_STANDART_IZINLER = ["goruntuleme", "duzenleme", "kaydetme", "silme"];
function rolSablonuIzinBirlestir(eskiYetkiler, sablonYetkileri, moduller) {
  const eski = (eskiYetkiler && typeof eskiYetkiler === "object") ? eskiYetkiler : {};
  const sonuc = { ...(sablonYetkileri || {}) };
  const korunan = [];
  const modulMu = (m) => (moduller || []).includes(m);
  Object.keys(eski).forEach((m) => {
    const v = eski[m];
    if (!modulMu(m)) {
      sonuc[m] = v;
      if (v && typeof v === "object") Object.keys(v).forEach((a) => { if (v[a] === true) korunan.push(`${m}.${a}`); });
      else if (v === true) korunan.push(m);
      return;
    }
    if (!v || typeof v !== "object") return;
    const ek = {};
    Object.keys(v).forEach((a) => { if (!ROL_STANDART_IZINLER.includes(a)) { ek[a] = v[a]; if (v[a] === true) korunan.push(`${m}.${a}`); } });
    if (Object.keys(ek).length) sonuc[m] = { ...(sonuc[m] || {}), ...ek };
  });
  return { yetkiler: sonuc, korunan };
}

// GELİR / GİDER KARTLARI (17 Eylül).
//
// Kullanıcı: *"Muhasebe tarafında gelir gider kartları açmamız lazım. Kârlılığımızı kontrol edecek,
// giderleri listeleyecek veya alışsız giderleri kapatacağımız kartlar... girişin çıkış karşılığı
// olmak zorunda çünkü."*
//
// SORUN: para hareketinin karşı tarafı yalnız CARİ olabiliyordu. Kira, elektrik, maaş, nakliye gibi
// alışı olmayan giderlerde karşı taraf yoktu — kasadan çıkıyor, "hiçbir yere" gidiyordu. Kârlılık
// bu yüzden hesaplanamıyordu.
//
// ÇÖZÜM: çift kayıt mantığının basitleştirilmiş hâli. Her para hareketinin karşı tarafı dörtten
// biri: cari, GİDER KARTI, GELİR KARTI ya da virman. Gider/gelir kartı = küçük bir hesap planı.
//
// GRUPLAR fonksiyona göre (Tek Düzen Hesap Planı'ndaki 730/760/770/780 ayrımının sadeleştirilmişi):
// üretim gideri mi, satış-pazarlama mı, genel yönetim mi, finansman mı. Kâr-zarar raporu bu
// gruplardan çıkıyor. `tdhp` alanı isteğe bağlı: muhasebeciye aktarımda 770.03 gibi kod taşınsın.
// KULLANICI TANIMLI GRUPLAR (20 Eylül): aşağıdaki liste BAŞLANGIÇ; kullanıcı Gelir/Gider
// ekranından grup ekleyip adını değiştirebiliyor. Her atölyenin gider yapısı farklı — "Fason
// işçilik" ya da "İhracat giderleri" gibi kendi başlıklarını kurabilmeli.
//
// TEK KAYNAK: genel gider defteri de, kâr-zarar dökümü de bu listeyi okuyor. Ayrı bir grup
// listesi tutmak, aynı kartın iki ekranda iki farklı grupta görünmesi demekti.
function giderGelirGruplari(tanimlar) {
  const ozel = tanimlar && tanimlar.giderGruplari;
  if (Array.isArray(ozel) && ozel.length > 0) return ozel;
  return GIDER_GELIR_GRUPLARI;
}

const GIDER_GELIR_GRUPLARI = [
  { key: "uretim", ad: "Üretim gideri", tur: "gider", tdhp: "730" },
  { key: "satis", ad: "Satış ve pazarlama", tur: "gider", tdhp: "760" },
  { key: "yonetim", ad: "Genel yönetim", tur: "gider", tdhp: "770" },
  { key: "finansman", ad: "Finansman", tur: "gider", tdhp: "780" },
  { key: "gelir", ad: "Diğer gelir", tur: "gelir", tdhp: "649" },
];

// İlk kurulumda liste boş kalmasın diye hazır kartlar. Kullanıcı ekler/siler; bunlar yalnız
// başlangıç önerisi (atölyenin gerçek kalemleri: kira, elektrik, işçilik, nakliye…).
const HAZIR_GIDER_KARTLARI = [
  { ad: "İşyeri kirası", grup: "yonetim" },
  { ad: "Elektrik · su · doğalgaz", grup: "yonetim" },
  { ad: "Telefon · internet", grup: "yonetim" },
  { ad: "Personel ücretleri", grup: "uretim" },
  { ad: "SGK · vergi", grup: "yonetim" },
  { ad: "Nakliye · kargo", grup: "satis" },
  { ad: "Makine bakım · onarım", grup: "uretim" },
  { ad: "Yakıt · araç", grup: "yonetim" },
  { ad: "Banka masrafı · faiz", grup: "finansman" },
  { ad: "Kırtasiye · sarf", grup: "yonetim" },
];

// VİRMAN SEBEBİ HAZIR ÖNERİLERİ (17 Eylül). Sabit liste DEĞİL: alan serbest yazılıyor ve daha önce
// yazılanlar öneri olarak çıkıyor (öğrenen liste). Bunlar yalnız ilk kullanımda liste boş kalmasın
// diye duruyor; kullanıcının yazdığı yeni sebep de bir dahaki sefere önerilere karışıyor.
const VIRMAN_SEBEPLERI = [
  "Döviz bozdurma",
  "Nakit çekme (bankadan kasaya)",
  "Nakit yatırma (kasadan bankaya)",
  "Hesaplar arası aktarım",
  "Kasa devri",
];
const SURUM = "1.744.979";
const SURUM_TARIHI = "2026-12-21";
const SURUM_NOTU = "YALNIZ YEREL (979): Yeni stok modeli açıkken (D1) Stok, Ürün Stok ve Depo ekranları miktar, ayrılan ve serbest stoğu yeni modelden gösteriyor; sipariş listesi ve kartında yeni modelin ayrılan / sevk / eksik sayısı görünüyor.";

// ================= SÜRÜM GEÇMİŞİ (23 Eylül, v1.421.0) =================
// Kullanıcı: "Bundan sonra sürümlerde yaptığımız değişiklikleri sürüm geçmişine not edelim;
// kullanıcılar bilgilensin. Tanımlar'da sürüm geçmişi kalsın: neler eklendi, değişti, hata vs."
// Her sürümde EN ÜSTE yeni kayıt eklenir. `surumdenetim.js` en üst kaydın SURUM ile aynı olmasını
// şart koşuyor: geçmişi yazmadan sürüm çıkarılamaz. GitHub'a yayınlarken "not" bu listeden gelir.
// Tarih: GG.AA.YYYY. Maddeler kullanıcı dilinde, kısa (teknik ayrıntı DEVAM-NOTU.md'de).
// TEK SAYFA SEKMESİ (v1.645.12 — kullanıcı: "Birden fazla oldu, kasa banka vs. iki girişe gerek yok, hepsini teke düşür"):
// Ödeme & Tahsilat alanının ekranları üst şeritte AYRI sayfa sekmesi açmaz; hepsi "odemetahsilat" sekmesinde (100 setTab).
// DÖNEM KAPANIŞI (v1.672.0 — kullanıcı onayıyla önerilen 10. madde). Tanımlar › Kullanıcılar sekmesinde Yönetici bir gün seçer;
// o gün DAHİL öncesine tarihli kayıt girilmez, o döneme ait fiş/hareket silinmez. Değer App'te her çizimde buraya
// yazılır (AKTIF_FIRMA gibi tek kaynak): kayıt hunileri (089 fiş, 100 cari/kasa hunisi, 205 kasa/banka, 260 cari
// kartı, fiş silme) prop zinciri kurmadan okur. Kilidi açmak = tarihi geri çekmek ya da boşaltmak (yalnız Yönetici).
let DONEM_KAPANIS_TARIHI = null;
function donemKilitliMi(tarih) {
  const t = String(tarih || "").slice(0, 10);
  return !!(DONEM_KAPANIS_TARIHI && t && t <= DONEM_KAPANIS_TARIHI);
}
// Kilitliyse uyarır ve true döner — çağıran `if (donemKilidiEngel(t, showToast)) return;` der.
function donemKilidiEngel(tarihler, showToast, islem = "Kayıt") {
  const liste = (Array.isArray(tarihler) ? tarihler : [tarihler]).filter(Boolean);
  const kilitli = liste.find(donemKilitliMi);
  if (!kilitli) return false;
  if (showToast) showToast(`${islem} yapılamaz: ${tarihYaz(DONEM_KAPANIS_TARIHI)} ve öncesi kapalı dönem (Tanımlar › Kullanıcılar › Dönem kapanışı)`);
  return true;
}

const SAYFA_SEKMESI_ALANI = { muhasebe: "odemetahsilat", cekler: "odemetahsilat", odemerapor: "odemetahsilat", bankaexcel: "odemetahsilat", teklif: "siparis" };   // teklif: v1.723.0, Sipariş'in alt sekmesi

const SURUM_GECMISI = [
  { surum: "1.744.979", tarih: "21.12.2026", eklenen: ["YALNIZ YEREL — tek arayüze geçiş U1 (okuma): yeni stok modeli açıkken Stok ve Ürün Stok listesinde miktarlar yeni modelin bütün depolardaki toplamı; Depo sekmelerinde stok, ayrılan, serbest ve ihtiyaç yeni modelden. Ekranın üstündeki şerit bunu ve yeni modelde tek varyanta eşlenemeyen renk / bedenleri söyler; Yenile düğmesi yeniden okur.", "Sipariş listesi ve kartında yeni modelin sayıları: satışta ayrılan / sevk / eksik, alışta ihtiyaca bağlı yoldaki miktar."], degisen: ["Yeni model açıkken eski rezervasyon defterinin stok dağıtımı (ilk giren ilk karşılanır) hesaplanmıyor; ayırmayı sunucunun kaydı belirliyor. İhtiyaca bağlı olmayan bekleyen alış bu hesapta yolda sayılmıyor (şeritte yazılı)."], duzeltilen: ["Yeni model açıkken Ürün Stok ve Depo, depodaki malı 0 / boş gösteriyordu (eski kayıt okunuyordu)."] },
  { surum: "1.744.978", tarih: "21.12.2026", eklenen: [], degisen: ["Kullanıcı menüsü: kaydında ad alanı olmayan kullanıcı «?» yerine kullanıcı adıyla görünür (yalnız ekranda; kayıt değişmez)."], duzeltilen: ["Veri okunamadığında açılan bulut giriş ekranından girilince oturum kaydedilmiyordu: sayfa yenilenince giriş yeniden soruluyordu. Artık kaydediliyor — yalnız doğrulanan bulut hesabı eşlenen kullanıcı kaydıyla aynı kişiyse; değilse giriş yapılmaz. Oturum süresi (12 saat) ve açılıştaki kimlik denetimi değişmedi."] },
  { surum: "1.744.977", tarih: "21.12.2026", eklenen: [], degisen: ["Kasa / banka hesabı silme (bulut açıkken) tek sunucu işlemi (M21 kasa_hesap_sil): hesap kapanır ve çöp kaydı aynı işlemde yazılır; hata olursa hesap açık kalır. Tekrar ya da iki cihazdan aynı anda silme tek çöp kaydı bırakır. Sunucuda işlev yoksa hesap silinmez."], duzeltilen: ["Pilot olayı: hesap kapanıp çöp kaydı hiç oluşmayabiliyordu (iki ayrı yazma).", "Giriş ekranı «yonetici» yazımını «Yönetici» kaydıyla eşleştirmiyor, sunucuya sormadan «hatalı» diyordu; bulunamayan ad artık sunucuya sorulur.", "Oturum düşünce «Yeniden giriş» ekranında başka kullanıcı adıyla girilince ekran eski kişide, istekler yeni kişinin kimliğiyle gidiyordu; artık yalnız aynı kişi yeniden girer.", "Açılışta kayıtlı ekran kullanıcısı ile bulut jetonu farklı kişilere aitse oturum geri yüklenmez; çalışırken ayrışırsa yazma durur ve çıkış yapılır."] },
  { surum: "1.744.976", tarih: "20.12.2026", eklenen: [], degisen: [], duzeltilen: ["Üretim teslimi geri alma (başka cihazda ya da önceki denemede zaten geri alınmış teslim): sunucudaki geçerli fiş denetimi eski stok tablosunun boş yanıtını «bu adımın geçerli fişi yok» sayıyordu — geçerli bir stok fişi varken geri alma yapılmış kabul edilebilirdi. Artık stok fişinin satırı okunamıyorsa sonuç «doğrulanamadı»dır: hiçbir değişiklik yapılmaz, ekran sunucudaki hâle getirilir."] },
  { surum: "1.744.975", tarih: "19.12.2026", eklenen: [], degisen: ["Hızlı tedarikçi ekleme («+ Yeni tedarikçi tanımla…», Stok ve ürün kartı) yalnız Cari kaydetme yetkisiyle görünür; yetkisizde yeni cari kartı açılmaz. Sunucu tarafı (M19, yalnız yerel): yeni cari kartı Cari kaydetme ister; cari kişisel bilgisi Fişler / Stok yetkilisine yalnız erişebildiği belgenin carisinde açılır; resmi unvan Cari görüntüleme ya da belgeye bağlı Fişler yetkisi ister."], duzeltilen: [] },
  { surum: "1.744.974", tarih: "19.12.2026", eklenen: ["Onaylanan muhasebe işlemleri sunucuda (M18, onay_karar_uygula) uygulanır: istek açılırken hedefin görüntüsü sunucuda saklanır; karar anında kayıt değişmişse «istek açıldıktan sonra kayıt değişti» iletisiyle uygulanmaz ve yeni istek gerekir. Aynı onay iki cihazdan ya da yeniden denemeyle gönderilse de işlem bir kez yapılır."], degisen: ["Onay panelinde sunucu sonucu ayrı gösterilir: gönderilmedi, sonuç belirsiz, sunucu reddetti, inceleme. Eski sürümde «Onaylandı» olup uygulanmayan muhasebe onayları incelemeye ayrılır; kapatılırsa uygulanmış SAYILMAZ."], duzeltilen: ["YALNIZ YEREL: onaylanan muhasebe işlemi yalnız Muhasebe ekranı açıkken çalışıyordu; ekran açılmazsa istek «Onaylandı» görünüp işlem hiç yapılmıyordu."] },
  { surum: "1.744.973", tarih: "19.12.2026", eklenen: [], degisen: ["Onay panelinde «Onaylanan işlem — sonuç sunucuda doğrulanmadı» bölümü: sonucu henüz doğrulanmayan onaylı işlemler burada görünür; rozet bunları da sayar."], duzeltilen: ["YALNIZ YEREL: onaylanan ürün silme yarıda kalırsa (çöp kaydı gönderildi, silme gitmeden sayfa kapandı) istek «Onaylandı» görünüp ürün duruyordu ve hiçbir şey işlemi tamamlamıyordu. Artık işlem kaydı sunucu sonucu doğrulanana kadar korunur; ürün/cari silmede sunucu sorulur, eksikse «Tamamla / Yeniden dene» aynı çöp kaydıyla yeniden dener (mükerrer çöp kaydı olmaz). Sipariş/üretim silme ve muhasebe işlemlerinin sonucu otomatik doğrulanamıyor: kayıt kalır, kontrol edip kapatılır."] },
  { surum: "1.744.972", tarih: "19.12.2026", eklenen: [], degisen: [], duzeltilen: ["YALNIZ YEREL: yönetici kararı sunucuya yazılıp yanıtı kaybolduğunda (bağlantı koptu) istemci «Karar sunucuya KAYDEDİLMEDİ» diyordu; sunucuda ise karar kayıtlıydı ve bağlantı gelince onaylanan işlem (ör. ürün silme) hiç uygulanmıyordu, istekte düğme de kalmıyordu. Artık karar gönderilmeden önce bu cihaza not edilir; sonuç okunamazsa ileti «sonuç bilinmiyor» der, işlem uygulanmaz ve istek karara kapanır («Sunucuya sor» düğmesi). Bağlantı gelince, uygulama açılınca ya da sekme öne gelince sunucu sorulur: karar oradaysa işlem bir kez uygulanır; karar ulaşmamışsa istek yeniden karara açılır. Karar kendiliğinden yeniden gönderilmez."] },
  { surum: "1.744.971", tarih: "19.12.2026", eklenen: [], degisen: [], duzeltilen: ["YALNIZ YEREL: bayat ekranda verilen ve sunucunun reddettiği onay kararı yerel listede kalıyor, aynı yöneticinin sonraki kararıyla birlikte yeniden gönderiliyordu; o yazma da başarısız sayılınca sunucuda onaylanmış isteğin işlemi hiç uygulanmıyordu. Artık reddedilen karar bu cihazda geri alınır, bekleyen kayıtlardan düşer ve gönderilmez; ileti sunucudaki durumu söyler. Yazma başarısız görünse de karar sunucuda bu tıklamayla kaydedilmişse işlem uygulanır."] },
  { surum: "1.744.970", tarih: "19.12.2026", eklenen: [], degisen: ["YALNIZ YEREL: onay isteği açıldığında «yönetici onayı istendi» iletisi sunucu kaydı kabul ettikten sonra çıkar; ret olursa nedeniyle söylenir."], duzeltilen: ["YALNIZ YEREL: yönetici kararı önce sunucuya yazılır; onaylanan işlem (ürün / cari / sipariş / üretim / muhasebe silme) yalnız karar kabul edilince uygulanır — önceden karar reddedilse de işlem yapılmış oluyordu. Karara bağlanmış istek yeniden karara bağlanmaz.", "YALNIZ YEREL: sunucunun reddettiği çek görseli için açık ileti (önceden yalnız şerit vardı, görsel kaydedilmiş gibi duruyordu)."] },
  { surum: "1.744.969", tarih: "19.12.2026", eklenen: [], degisen: ["YALNIZ YEREL: kaynak silme kapısı (968) önbelleksiz — her silmede çöp işlevi yeniden yoklanır, oturum ortasında M14 geri alınırsa silme gitmez; çöp yazmasında işlev yok yanıtı önceki «var» bilgisini düşürür. Yoklama doğrulanamazsa (ağ / sunucu) silme kalıcı ret CP-BILINMIYOR-KAYNAK olarak incelemeye düşer; bekleyen deftere girmez, yeniden kurulum sonrası kendiliğinden gönderilmez. Tanım öğesi çıkarma kapısı sunucunun o an okunan satırına göre (968 sonrası düzeltme). Sunucu tarafı (ayrı paket, yalnız yerel): M15 onay istekleri ve çek görselleri erişimi."], duzeltilen: [] },
  { surum: "1.744.968", tarih: "19.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (M14 4. tur): çöp işlevi sunucuda yokken kaynak kayıt silmesi (ürün / cari / sipariş / üretim silme, koli / teklif / model / görev silme, tanım öğesi çıkarma) gönderilmez; kalıcı ret olarak incelemeye düşer, kayıt silinmez. İşlevin varlığı bilinmiyorsa (bağlantı) silme bekletilir, yeniden denenir. M14 4. tur sunucu değişiklikleri (liste silme yetkisi, görevi veren kişi / Yönetici kuralı, tanım türüne göre silme yetkisi) bu istemciyle birlikte yalnız yerelde ölçüldü."], duzeltilen: ["967'de M14 yokken çöp kaydı reddediliyor ama kaynak kayıt yine siliniyordu (geri yüklenecek kopya kalmıyordu)."] },
  { surum: "1.744.967", tarih: "19.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (M14 3. tur): çöp yazma / silme işlevi sunucuda yoksa istemci eski doğrudan yola (POST / DELETE cop) dönmez; o çöp yazması kalıcı ret olur, incelemeye düşer, hiçbir şey silinmez. M14 3. tur sunucu değişiklikleri (hareket / çek / kasa-banka çöp kaydı silme yetkisi, geri yükleme doğrulaması) bu istemciyle ölçüldü."], duzeltilen: ["Çöp Kutusu: sunucunun reddettiği kalıcı silme / boşaltmada kayıt kutudan kalkıyor, ileti çıkmıyordu (yenilemede de geri gelmiyordu) — reddedilen kayıt artık kutuda \"Çöp kaydı reddedildi\" etiketiyle kalır, ileti ret nedenini söyler; \"silindi\" yalnız sunucu silince."] },
  { surum: "1.744.966", tarih: "19.12.2026", eklenen: ["Çöp Kutusu kartında silme durumu: \"Silme bekliyor\" (kaynak kayıt henüz silinmedi), \"Sunucuya gitmedi\", \"Silme reddedildi\" (kaynak sunucuda duruyor) ya da \"Çöp kaydı reddedildi\" — tamamlanmamış silme, tamamlanmış gibi görünmez."], degisen: ["YALNIZ YEREL (M14 2. tur): çöpten çıkarma, kalıcı silme, boşaltma ve süre budaması dar sunucu işleviyle (`cop_sil`) gider; koşulları sunucu uygular (yönetici 30 gün sonra, herkes 90 gün sonra, geri yüklenen kaydın çöpü kaydetme yetkisiyle). Reddedilen silme incelemeye alınır. Bekleyen (kaynağı henüz silinmemiş) çöp kaydı yerelden çıkarılınca sunucudaki niyeti de iptal edilir.", "Tanımlardan öğe silerken tanım yazması, çöp kaydının sunucuya ulaşmasını bekler (sunucu tanım çöpünü yalnız silmeyle aynı işlemde kabul eder)."], duzeltilen: [] },
  { surum: "1.744.965", tarih: "19.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (M14): çöp kaydı dar sunucu işleviyle (`cop_yaz`) yazılır. Sunucu kaydı, kaynak kaydın bu oturumda silindiğini doğrulayınca yayınlar; çöp kaydı silmeden önce gönderildiyse silmeyle AYNI işlemde. Silen kişi ve zaman sunucudaki oturumdan yazılır; aynı kaydın tekrarı ikinci çöp kaydı açmaz; başka kullanıcının çöp kaydı değiştirilemez."], duzeltilen: ["Çöp kaydı her kullanıcıda sunucuya yazılamıyordu (403 — gizli sütun kuralı); kaynak kayıt silinirken çöp kaydı düşüyordu. Kaynağın silinmesi reddedilirse çöp kaydı da yayınlanmaz."] },
  { surum: "1.744.964", tarih: "19.12.2026", eklenen: [], degisen: [], duzeltilen: ["YALNIZ YEREL (K-249-6): sunucunun kalıcı olarak reddettiği değişiklik, aynı listede / tabloda başka bir kayıt başarıyla kaydedilince onunla birlikte sunucuya gidiyordu (ör. reddedilen koli silmesi, sonraki koli silinirken uygulanıyordu). Artık reddedilen kayıt incelemede kalır, ekranda değişiklik korunur; sayfa yenilense ya da kullanıcı değişse de kendiliğinden gönderilmez — yalnız inceleme şeridindeki \"Yeniden dene\" ile. İncelemede kayıt varken firma değiştirilemez. Bağlantı hatası (sonucu belirsiz) eskisi gibi bekler ve aynı yazım kimliğiyle yeniden gönderilir."] },
  { surum: "1.744.963", tarih: "19.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (Park B): oturum kapanırken gönderilmemiş cari / sipariş / ürün vb. kayıtlar bu cihazda TAM SATIR yerine yalnız değişen alanlar (+ çakışma için önceki değerler ve beklenen sürüm) olarak saklanıyor; sunucu temeli bilinmeyen kayıt tahminle bölünmüyor, korunup incelemeye alınıyor. Eski park kayıtlarına dokunulmuyor."], duzeltilen: [] },
  { surum: "1.744.962", tarih: "19.12.2026", eklenen: [], degisen: [], duzeltilen: ["YALNIZ YEREL: kalan üç erken başarı iletisi (koli silindi, kategori güncellendi, teklif kopyalandı) sunucu sonucuna bağlandı; ret → \"SUNUCUYA KAYDEDİLMEDİ\" + inceleme, gönderilemeyen → \"kaydedilmiş SAYILMAZ\". Değişiklik ekranda korunur."] },
  { surum: "1.744.961", tarih: "19.12.2026", eklenen: ["Okuma yetkisi (sunucu M13 ile): cari listesi herkese yalnız kimlik / unvan / kod / tür (ve fiyat grubu, para birimi) olarak gelir; telefon, vergi no, adres, e-posta, TC kimlik no, WhatsApp gibi kişisel bilgiler Cari görüntüleme ister (Fişler görüntüleme fatura alıcı bilgisini, Stok görüntüleme sevk adresini / şubeleri görür). Siparişin müşteri kodu, notu ve ek bilgileri Sipariş görüntüleme ister. Fiş, cari hareketi ve kasa bilgisi ilgili görüntüleme yetkisine bağlı; tutar gizliliği aynen."], degisen: ["Cari ve sipariş tam satırı `cariler_oku` / `siparisler_oku` işlevinden okunur (doğrudan okuma reddedilince); sevk ekranının cari adresi ve yazım sonucu sorgusu da aynı yoldan.", "Görme yetkisi olmayan kullanıcının kaydında gizli alan sunucuya gönderilmez (boş diye yazılıp sunucudaki değeri silmez); sunucu ayrıca böyle bir değişikliği reddeder (M1301 / M1302)."], duzeltilen: ["Koli ekleme / düzenleme, teklif ve modelhane kayıtları, model rengi ve asorti tanımı, asorti barkodu, üretim kaydı, hammadde alış siparişi ve fiyat listesi birim eşitleme iletileri sunucu sonucunu beklemeden \"oluşturuldu / güncellendi\" diyordu; artık ret ya da bekleyen durumda \"sunucuya kaydedilmedi\" yazıyor."] },
  { surum: "1.744.960", tarih: "19.12.2026", eklenen: ["Sipariş satırında ve cari kartı başlığında \"sunucuya kaydedilmedi — inceleme\" / \"sunucuya gönderilmedi — bekliyor\" işareti: reddedilen ya da gönderilemeyen değişiklik cihazda korunuyor ama sunucu kaydı gibi görünmüyor"], degisen: [], duzeltilen: ["YALNIZ YEREL (K-1 yerel ölçümü): yetkisiz sipariş kaydı sunucuda 403 ile reddedildiği hâlde \"Sipariş oluşturuldu\" yazıyordu; Fiyat Listesi \"Farklı kaydet\" reddedildiği hâlde \"oluşturuldu — N ürün fiyatı yazıldı\" diyordu. İleti artık sunucu sonucuna göre (sipariş ekleme / güncelleme, fiyat listesi Kaydet / Farklı kaydet).", "YALNIZ YEREL: \"Bu işlem için yetkiniz yok\" (42501) ve oturum açıkken gelen 42501 / permission denied kalıcı ret sayılmıyordu — bekleyen defterde inceleme işaretsiz kalıp dakikalık denemeye girebiliyordu. Artık inceleme işaretli, kendiliğinden gönderilmez; kayıt silinmez, sahibe park değişmez."] },
  { surum: "1.744.959", tarih: "18.12.2026", eklenen: [], degisen: [], duzeltilen: ["YALNIZ YEREL (049, 959 — son aday K22 ölçümü): görmesi bilinmeyen mali park 955'ten beri koşulsuz `~CASU` adıyla açılıyordu; ücret görmeyen kullanıcı (cari + alış + satış) kendi teklif / fatura parkını geri alamıyor, kayıtlar gönderilmeden parkta kalıyordu (veri düşmedi). Artık \"U\" yalnız park içeriği ücret taşıyorsa (Tanımlar, ürün / çöp kopyası) ya da içerik bilinmiyorsa istenir; C/A/S şartı ve temkinli yön değişmedi."] },
  { surum: "1.744.958", tarih: "18.12.2026", eklenen: [], degisen: [], duzeltilen: ["YALNIZ YEREL (M8, 958): pasif cariye faturalı sevk / satış / alış faturası yazılabiliyor ve bekleyen alış faturası onaylanabiliyordu — artık önizleme, yazım ve onay pasif caride açık ret (M2815; cari yoksa M2814) verir, irsaliye / stok / fatura / cari kaydı değişmez. Önizlemeden sonra pasifleştirilen cari de yakalanır; pasifleştirme ile aynı anda yazılan fatura sıraya girer."] },
  { surum: "1.744.957", tarih: "18.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (7a, M11, 957): maliyet onayı koruması yeni ürün yolunda da — ücret ve alış fiyatı görme yetkisi olmayan kullanıcı yeni üründe maliyet onayı oluşturamaz (açık ret, kayıt yapılmaz); maliyet onaysız ürün açma değişmedi."], duzeltilen: [] },
  { surum: "1.744.956", tarih: "18.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (7a, 956): maliyet onayının tutarı (işçilik + hammadde alışından türetilen tam maliyet) ücret ya da alış fiyatı görme yetkisi olmayan kullanıcıya gösterilmez; onay kutusu ve fiyat listesi yalnız onay tarihini ve «tutar gizli»yi gösterir. Bu kullanıcı maliyet onayını değiştiremez (sunucu da reddeder)."], duzeltilen: ["YALNIZ YEREL (7a, 956): fiyat görme yetkisi olmayan kullanıcıda (ör. Depo) ürün kartı başlığı «Alış: 0.00 TRY» gösteriyordu — artık «gizli»; satış, stok değeri, hammadde değeri ve kâr da gizli fiyattan hesaplanmaz. Kayıtlı fiyat değişmez.", "YALNIZ YEREL (7a, 956): iptal edilen maaş fişinin istek kimliğiyle yeniden gönderim artık açık ret verir (iptal fişi «yazıldı» sayılmaz, başka ayın fişi bu ayınki sanılmaz); uygulama yeni kimlikle yeniden dener, ay / kişi için yine tek aktif fiş yazılır.", "YALNIZ YEREL (7a, 956): maliyet yazdırmada ve ürün kartı satış önerisinde gizli maliyet «0,00» toplam / satış fiyatı üretiyordu — artık «gizli»; türetilmiş maliyet ya da kârdan ücret çıkarılamaz.", "YALNIZ YEREL (7a, 956): aynı tarayıcıda ücret gören kullanıcıdan Depo / Sevk kullanıcısına geçişte açık Tanımlar kopyasında önceki kullanıcının maaş / ücret / işçilik değerleri kalıyordu — artık atılır; bekleyen yazma sahibine bağlı park edilir, silinmez, sahibi dönünce gönderilir."] },
  { surum: "1.744.955", tarih: "17.12.2026", eklenen: ["YALNIZ YEREL (7a, M11, 955): ay başı maaş tahakkuku sunucuda — bekleyenler ve tutar sunucudan; tutarı görmeyen kullanıcı «tutar gizli» görür, onaylayabilir (cari kaydetme yetkisiyle). Maaşı tanımsız / sıfır personel şeritte adıyla gösterilir, yazılmaz. «Onayla»ya yeniden basmak güvenli: aynı ay / kişi için ikinci fiş yazılmaz."], degisen: ["Maaş (Tanımlar › bölüm personeli, cari kartı personel bilgileri), ara proses ücreti, reçete şablonu işçiliği ve ürün kartı işçilik ücretleri ücret görme yetkisine bağlı; gizliyken «gizli», düzenleme ücret görme + tanımlama ile. Ürün maliyeti, maliyet yazdırma, finans raporu mamul değerlemesi gizli işçilikte «gizli» (0 değil). Yeni personel maaşsız eklenir; boşaltılan maaş 0 değil «tanımsız» olur."], duzeltilen: ["Ücret gören kullanıcıdan sonra aynı cihazda ücret görmeyen açınca yerel ürün / çöp / Tanımlar kopyasındaki ücret ve maaşlar artık silinir ya da maskelenir (görme özeti «U»).", "Maaş tahakkuku şeridi uygulama girişten önce yüklendiğinde giriş sonrası hiç çıkmıyordu; oturum açılınca yeniden okunur."] },
  { surum: "1.744.954", tarih: "17.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (954): sonucu belirsiz üretim planlama isteğinin düğmesi artık gerçek davranışını söylüyor — «Aynı isteği gönder (sonucu getir ya da tamamla)»: ilk istek yazıldıysa sonucu gelir, hiç ulaşmadıysa aynı istekle şimdi tamamlanır. Mekanizma değişmedi."], duzeltilen: [] },
  { surum: "1.744.953", tarih: "17.12.2026", eklenen: ["YALNIZ YEREL (M10, D1 sipariş → üretim, 953): sonucu bilinmeyen üretim planlama isteği bu cihazda kullanıcı adına saklanır, sayfa yenilense de kaybolmaz; «Sonucu sunucudan öğren» aynı isteği gönderip ilk işlemin sonucunu getirir. Planı geri alma ekrandan «Planı geri al» olarak çalışır; başlatılmış emir, zaten geri alınmış plan ve yetki retleri açık iletiyle gösterilir."], degisen: [], duzeltilen: ["D1'de (eski yol kapalı) yeni üretim emri — planlamadan ya da elle açılan — artık eski adım şablonuyla değil yeni modelin başlangıç hâliyle (boş ilerleme) yazılır: önceden Stok (yeni model) › Üretim emri «proses ilerlemesi var» diye başlatmıyordu (uçtan uca ekran sınamasında bulundu). Plan geri almada yetki reddi eksik yetkiyi sunucunun metninden gösterir [42501]."] },
  { surum: "1.744.952", tarih: "17.12.2026", eklenen: ["YALNIZ YEREL (M10, D1 sipariş → üretim): yeni stok modeli açıkken sipariş kaleminden üretim planlama yeniden çalışır — emir rezervasyon bağı boş açılır, \"bu emir şu kalem için açıldı\" bilgisi ayrı köken kaydında tutulur (ayırma sayılmaz). Aynı onayda üretim + satın alma tek sunucu işlemidir; biri reddedilirse ikisi de yazılmaz. Planı geri alma (başlamamış emir) tek işlem. Teslim Al ekranı emrin kaynak siparişini ve kalemini gösterir; \"Bu miktarı kaynak siparişe ayır\" açıkça işaretlenirse mamul girişi ve ayırma aynı işlemde yazılır (ayırma reddedilirse teslim de yazılmaz; yalnız bu teslimde giren ve siparişin açık ihtiyacını aşmayan miktar; stok · ayirma yetkisi gerekir). İşaretlenmezse mamulün serbest stoğa gireceği açıkça yazılır."], degisen: [], duzeltilen: [] },
  { surum: "1.744.951", tarih: "17.12.2026", degisen: [], duzeltilen: ["YALNIZ YEREL (B-1c): sonucu belirsiz satın alma planlama isteği bu cihazda kullanıcı ve firmaya bağlı kalıcı kayıtta saklanır (sayfa yenilense de istek kimliği ve içerik korunur, kendiliğinden gönderilmez; sipariş listesinde ve planlama bölümünde \"Aynı isteği gönder\"; çözülene kadar yeni satın alma planlaması yapılmaz; başka kullanıcının kaydı gösterilmez, yalnız sayısı söylenir). Sunucu (M7b2b): kayıtlı istek sonucu yalnız isteği yazan kullanıcıya döner, başkasına M2426. Bozuk / eksi / sonsuz ürün alış fiyatı planlamada sessizce eksik sayılmaz — ürünü ve değeri söyleyen veri hatası, planlama yapılmaz. Ürün kartı: boş alış fiyatı artık 0 değil, boş (fiyat eksik) yazılır; açık 0 korunur; eksi / bozuk değer kaydedilmez; kartta \"fiyat eksik\" gösterilir."], eklenen: [] },
  { surum: "1.744.950", tarih: "17.12.2026", degisen: [], duzeltilen: ["YALNIZ YEREL (B-1b): satın alma planlamasının açtığı yeni alış kaleminde ürünün alış fiyatı yoksa fiyat artık boş (eksik) kalır — önceden 0 yazılıyordu; açıkça kayıtlı 0 aynen korunur. Planlama eksik fiyat yüzünden durmaz; fatura eksik fiyatla hazırlanamaz (sunucu M8). Hammadde satın alma planlamasında da aynı. Bağlantı koptuğu için sonucu bilinmeyen satın alma planlaması, aynı seçimle yeniden onaylanınca aynı istek olarak gönderilir: ilk gönderim yazıldıysa o sonuç gelir, ikinci alış oluşmaz. Aynı onayda üretim yazılıp satın alma reddedilirse ileti üretimin kaydedildiğini söyler ve yeniden denemede yalnız satın alma gönderilir. Canlıya kurulu DEĞİL."], eklenen: [] },
  { surum: "1.744.949", tarih: "17.12.2026", degisen: [], duzeltilen: ["YALNIZ YEREL (E-4 bulguları B-1 / B-2 / B-3; sunucu M7b2b): satın alma planlaması bulutta tek sunucu işlemiyle yazılır — alış siparişi, satış kaleminin bağı ve bölünen kalan parça birlikte; herhangi bir ret hepsini geri alır, paket yoksa işlem açık nedenle durur. Kalan parçanın fiyatı ve öteki alanları sunucudaki satırdan korunur (fiyatı görmeyen kullanıcının planlaması artık satış fiyatını silmez). Alış kalemi fiyatı bugünkü kuralla (ürünün alış fiyatı; görmeyen kullanıcıda boş). Boş fiyat kayıtta sıfıra dönmez. Sipariş kartı, formu, listesi ve çıktısında gizli fiyat «gizli», eksik fiyat «fiyat eksik», gerçek sıfır «0» yazılır; eksik fiyatlı toplam rakam olarak gösterilmez. Canlıya kurulu DEĞİL."], eklenen: [] },
  { surum: "1.744.948", tarih: "17.12.2026", degisen: [], duzeltilen: [], eklenen: ["YALNIZ YEREL (dilim 6, sunucu M7b4 tamamlama; ara aşama): kayıt değiştiren her sunucu işlemi tek bir işlem izi satırı yazar (aynı işlemdeki tüm tablolar birleşir; reddedilen / geri alınan işlemde iz yok; kendi izini yazan işlemlerde ikinci iz yok). Kullanıcı listesi: yönetici tam listeyi görür; diğer kullanıcıya kendi kaydı ve başkalarının yalnız adı / rolü döner, başkasının e-postası dönmez. Maskeli listeyle Tanımlar kaydedilince saklı e-postalar korunur. Ortak cihazda başka kullanıcı e-postasıyla giriş yapar; ad ile girişte e-postası gizli kayda bağlanmaz (bulut ön giriş + oturum geri yükleme düzeltildi). Kendi izini yazan işlemlerin ikinci iz üretmesi (947 bağlam denetimi) düzeltildi. Canlıya kurulu DEĞİL."] },
  { surum: "1.744.947", tarih: "17.12.2026", degisen: [], duzeltilen: [], eklenen: ["YALNIZ YEREL (dilim 6 dar kapanış, sunucu M7b4 genişletmesi; ara aşama, kabul DEĞİL): okuma yanıtlarında e-posta ve kullanıcı kimliği (uuid) yok; işlemi yapan kişinin adı yalnız «işlemi yapan kişiyi görme» izni olan ve belgeyi görebilen kullanıcıya döner, mali gizlilik bayrağı kapalıyken de. Fatura ekranında hazırlayan / onaylayan / iptal eden, arşivde silen kişi izin yoksa «gizli» yazar. Kayıt değiştiren işlemlerin sunucu izi yazmayla aynı işlemde tutulur (islem_izi; ekranı yok). Canlıya kurulu DEĞİL."] },
  { surum: "1.744.946", tarih: "17.12.2026", degisen: [], duzeltilen: [], eklenen: ["YALNIZ YEREL (dilim 6, sunucu M7b4): işlemi yapan kişi sunucunun doğruladığı oturum kimliğinden yazılır; istemciden gelen ad / kullanıcı kimliği yok sayılır. Teklif → sipariş dönüşümünün izi dönüşümle AYNI sunucu işleminde yazılır. Yeni `Geçmiş görme` kutusu (`fiyat.gecmisGor`, varsayılan kapalı): kişi adı yalnız bu izni olana ve görebildiği kayıtta döner; tutar ve açıklamaları AÇMAZ. Canlıya kurulu DEĞİL. Günlük ekranı kişi gizliyse «Gizli», kendi kaydıysa «Siz» yazar; dönüşümde istemci artık `olusturan` göndermez ve ikinci günlük satırı yazmaz."] },
  { surum: "1.744.945", tarih: "17.12.2026", degisen: [], eklenen: ["YALNIZ YEREL (7b-3, sunucu M7b3, 'teklif' bayrağı): teklif ve fatura için maskeli okuma (`teklif_oku`, 045): tutarı görme yetkisi olmayana kalem fiyatı / KDV / not / kur gelmez, kalem ve belge `gizliAlanlar` taşır; ekranda ve PDF / WhatsApp çıktısında «gizli» yazar (sıfır değil), teklif toplamı «gizli». Tekliften siparişe dönüşüm sunucuda (`teklif_siparise_cevir`): fiyat sunucudaki kaynak tekliften alınır, istemci fiyatı görmese de sıfıra dönmez; fiyat eksik ya da geçersizse açık retle durur (KR170); teklif okunduktan sonra değişmişse bayat önizleme reddedilir (KR169); aynı kimlikle yeniden gönderim ikinci sipariş kurmaz. Arşiv ve çöp aynı maskeyle okunur. Maskeli teklif düzenlenmez / silinmez / kopyalanmaz (sunucu var olan kaydın yazımını KR168 ile reddeder). Teklif ve fatura yerel kopyaları (`teklif:data`, `fatura:data`) mali yerel kopya ailesine alındı."], duzeltilen: [] },
  { surum: "1.744.944", tarih: "17.12.2026", duzeltilen: ["YALNIZ YEREL (K-E4-1): mali görme yetkisi daralınca park edilen bekleyen kayıt, yetki geri gelince sürüm koşulsuz gönderiliyordu — arada başka işlemle değişmiş değerin üstüne eski değer yazılıyordu (ölçüm: 14 yerine 12). Park geri konunca kaydın beklediği sürüm de geri konur: sunucu aradan değiştiyse yazma durur, sunucudaki değer korunur, kayıt «İnceleme gerekiyor»a alınır (bu cihazın değişikliği silinmez). Kendi yazmanızın yanıtı kaybolduysa tanınır ve eksik kısım tamamlanır."], eklenen: ["«İnceleme gerekiyor» şeridinde sürüm çakışmasında bu cihazdaki değer ile sunucudaki güncel değer alan alan gösterilir; fiyat / tutar gibi görme yetkiniz olmayan alanlar karşılaştırılmaz ve gösterilmez.", "Stok (yeni model) › «Açılış stoğu» sekmesi (yalnız Yönetici, stok kaydetme izniyle): açılış fişi yalnız burada girilir — tür seçimi yok, fiş türü sabit Açılış. «Yeni fiş» ekranı yine Giriş / Çıkış / Transfer; açılış orada sunulmaz. Sunucu Yönetici olmayan açılış fişini reddeder (değişmedi)."], degisen: ["Yetki yeniden daralınca «İnceleme gerekiyor» şeridi ekrandan hemen kalkar (inceleme kaydı demetle park edilir; önceden şerit sayfa yenilenene kadar açık kalabiliyordu)."] },
  { surum: "1.744.943", tarih: "17.12.2026", duzeltilen: ["Kâr / zarar › bölüm dökümü: gizli maaş aylık dökümde, sezon payında ve «dağıtılamayan maaş» notunda artık 0 sayılmıyor; değer bilinmiyor olarak taşınır ve «gizli» yazılır (önceden dağıtılamayan tutar gizli kısmı sessizce dışarıda bırakıyordu)."], degisen: ["Yeni stok modeli (D1) açıkken eski stok fişi yolları (stok giriş / çıkış, ürün açılışı, alış / satış fişi, sevk, üretim teslimi, İşi Ver, numune …) sunucuya gitmeden durur; ileti işlemin «Stok (yeni model)» ekranından yapılacağını söyler, hiçbir şey kaydedilmez. Para fişi (tahsilat, ödeme) etkilenmez.", "Tanımlar › Bakım: Veritabanını Sıfırla yeni stok modelinde sunulmaz (yalnız eski tabloları boşaltırdı).", "Teklif → sipariş: fiyatı kullanıcıdan gizli (maskeli) kalem içeren teklif siparişe dönüştürülmez, açık ileti verilir; önceden gizli fiyat 0 fiyatlı sipariş kalemine dönüşebilirdi. Bugün teklif fiyatı maskelenmiyor (7b-3 açık) — görünen davranış aynı."], eklenen: [] },
  { surum: "1.744.942", tarih: "17.12.2026", duzeltilen: [], degisen: ["Faturalar sınır notu: kesin fatura yine değişmez; sunucuda düzeltme paketi (M9) kuruluysa hatanın ayrı düzeltme belgesiyle giderileceği yazılır, kurulu değilse eski sınır (iade / düzeltme yok) yazılır."], eklenen: ["Kesin fatura düzeltmesi (yalnız yerel; sunucu M9): Faturalar listesinde kesin faturada «Düzelt / iade». Satırların net durumu (yalnız kesinleşmiş düzeltmeler düşülür); tam ya da kısmi düzeltme — satır başına miktar (iade / eksik) ya da yeni birim fiyat (yalnız indirim); düzeltme belge tarihi ve zorunlu gerekçe. Sunucu önizlemesi kaynak faturanın sabit fiyat / KDV / kurundan hesaplar ve cari bakiyesini önce / sonra gösterir. Düzeltme önce bekleyen olarak hazırlanır, onayda tek ters cari satırı yazılır (satış → Alacak, alış → Borç); bekleyen gerekçeyle iptal edilir, kesin düzeltme iptal edilmez.", "Fiziksel iade: düzeltmeyle birlikte (onayda aynı işlemde) ya da ayrı işlem olarak; satış iadesi depoya giriş, alış iadesi depodan çıkış; fatura satırı miktarını aşamaz. Düzeltme ve iade miktarı yeniden faturalanabilir yapmaz. Ödeme kayıtlarına dokunulmaz."] },
  { surum: "1.744.941", tarih: "17.12.2026", degisen: [], eklenen: ["Faturalar (yalnız yerel; sunucu M8): Stok (yeni model) › Faturalar sekmesi — satış faturası sevk satırlarından, alış faturası mal kabul satırlarından hazırlanır; önizlemede fiyat, KDV oranı ve kaynağı, kur, kur tarihi, belge tarihi, defter ve toplam görünür; fiyatı göremeyen oturumda değer «gizli» yazar, sıfır sayılmaz. Alış faturası bekler; fatura.alis_onay izniyle onaylanır ya da nedenle iptal edilir. Yazdırma.", "Satış sevkinde «Faturalı sevk» seçeneği (fatura.satis izni): sevk ve satış faturası tek işlemde yazılır, biri reddedilirse hiçbiri kalmaz. Faturasız sevk ve sonradan fatura da sürer.", "Sıfır toplamlı fatura cari hareketi üretmez.", "Sınır: bu fatura iç belgedir, resmî e-fatura entegrasyonu değildir; kesinleşen faturanın mali düzeltmesi / iade faturası henüz yoktur."], duzeltilen: ["Mal kabul (yeni model): yeni kurulumda siparişli kabulün alış siparişi ve cari listeleri boş geliyordu (liste, yeni şemada olmayan bir sütuna göre sıralanıyordu); artık sipariş tarihine göre sıralanır."] },
  { surum: "1.744.940", tarih: "17.12.2026", degisen: ["Satış siparişi formu (yeni model D1): kalem, alıştaki gibi varyant + birim kimliğiyle yazılır; birim ürünün satışta izinli birimlerinden seçilir. Satışta barkodla ekleme açık kalır (kalem kimliksiz yazılır, sevk ekranında doğrulamayla eşlenir).", "Sipariş kapatma: yeni modelde eşlenmiş kalemi olan sipariş SİLİNMEZ, iptal edilir (sevk / kabul eski fiş izi bırakmıyor). Ayrılmış malı olan sipariş, ayırma çözülmeden iptal edilemez (sunucu M2528)."], eklenen: ["Stok (yeni model) › Satış sevki (yalnız yerel; sunucu M5): sipariş seçimi; kalem başına eşleme, ana miktar, ayrılan (depo depo), sevk edilen, kalan, faturalanabilir; kimliksiz kalem için doğrulamalı eşleme; ayırma / çözme paneli (yalnız o kalemin ihtiyacı); depo + miktar girerek kısmi sevk; teslim şubesi, adres, plaka, şoför, koli, açıklama; irsaliye listesi, yazdırma (fiyatsız), bilgi düzeltme, geri alma (Stok · Silme + Sevk).", "Tanımlar › Kullanıcılar: Stok (yeni model) işlemlerine \"Satış sevki (irsaliye)\" izni (A5 kurulu tabanda görünür).", "Cari kartı: Teslim yerleri (şubeler) — ad + adres; sevkte seçilir, irsaliyeye kopyalanır."], duzeltilen: [] },
  { surum: "1.744.939", tarih: "17.12.2026", degisen: [], eklenen: ["Sipariş kalem fiyatı gizliliği (yalnız yerel; sunucu M7b2, 'siparis' bayrağı): Satış siparişinde satış, Alış siparişinde alış fiyatı izni; tür belirsiz / başka → ikisi. Fiyatı göremeyen oturum kalem fiyatını alamaz (maskeli okuma `siparis_kalemleri_oku`, silinen arşivi ve çöp kopyası da maskeli) ve fiyat alanı gönderemez (değeri ne olursa olsun KR168; eksik fiyat aynen korunur, çöpten geri almada arşivden doldurulur). Kalem bağlı cari hareketi (teslim, cari fişinde siparişe bağlı kalem) fiyat görme izni ister; fiyatlı siparişin türünü değiştirme ve kalemi başka türde siparişe taşıma iki türün iznini ister. Üretim planlaması (kalem bölme) fiyatı sunucudaki kaynaktan kopyalar, durmaz."], duzeltilen: ["Sipariş formu: fiyatı gizli kaleme miktar eklemek fiyatı kutudaki değerle eziyordu; gizli kalemde fiyat artık yazılmaz. Fiyat görme izni olmayan kullanıcının yeni kalemi ve satın alma planlaması fiyatsız yazılır (sunucu reddetmez). Sipariş kartı, liste, özet, rapor ve PDF / WhatsApp / e-posta çıktısı gizli fiyatı 0 yerine \"gizli\" gösterir; kısmi toplam gösterilmez. Gizli fiyatlı siparişte teslim istek gönderilmeden açık iletiyle durur.", "Sipariş kartı başlığındaki \"Fiş P.Birimi\" paneli gizli fiyatlı siparişte gösterilmez (toplamı gizli tutardan hesaplanırdı)."] },
  { surum: "1.744.938", tarih: "17.12.2026", degisen: [], eklenen: ["Mali etkili fiş (car / kas / çek izi olan) iptali, silme yetkisine EK OLARAK fişin tutarını görme izni ister (sunucu M7b1-fk `fis_iptal`, KR168; tekil, toplu, rezervasyonlu ve üretim silme aynı yoldan). Bağlı fiş de denetlenir. Yalnız stok fişinde işlem yetkisi değişmedi."], duzeltilen: ["Gün sonu e-postası (sunucu işlevi): fiş defteri gece denetimi bölümü her gruba süzülmeden gidiyordu (937'deki \"tutar taşımaz\" notu yanlıştı) — üç izni birden olmayan gruba başlık / satır tutarı ve iptal sebebi çıkarılır, sorun sayısı kalır (264 `gunSonuDenetimSuz`).", "Gün sonu sunucu işlevi cari satırlarını fiş bağı olmadan okuyordu (`cari_hareketleri` görünümünde `fis_id` yok) → satış / alış fişi satır kuralı uygulanmıyordu; bağ `car_hareket`'ten okunur.", "Gün sonu: mali gizlilik bayrağı okunamazsa rapor maskesiz gönderiliyordu; artık yalnız \"tablo yok\" maskesiz sayılır, başka hata raporu durdurur.", "M7b1-fk geri alma dosyası 937'de satır sonları (CRLF) kaybolmuş hâlde yazılmıştı (lst_belge gövdesi m7c'den farklı dönüyordu); yeniden üretildi."] },
  { surum: "1.744.937", tarih: "17.12.2026", eklenen: ["Tanımlar › Kullanıcılar: \"Alış fiyatlarını görebilir\" / \"Satış fiyatlarını görebilir\" kutuları (cari kutusunun içinde; `yetkiler.fiyat.alisGor / satisGor`).", "Gün sonu e-postası alıcının yetkisiyle süzülür: aynı yetkideki alıcılar bir grup, her gruba ayrı e-posta; görme izni olmayan gruba tutar gitmez (\"gizli\" yazar). Sunucu işlevi (supabase-gun-sonu-fonksiyonu.ts) yeniden yapıştırılmalı."], duzeltilen: ["Mali görme yetkisi / kullanıcı / firma değişince bu cihazdaki cari, kasa ve fiş defteri kopyaları silinir; bekleyen kayıtlar sahibine bağlı korunur (\"mali park\"), yetki geri gelince geri konur; çakışırsa silinmez, Yönetici'ye bildirilir.", "Gizli tutar toplam, süzgeç ve raporlarda sıfır sayılmaz; bozuk veri (\"hatalı veri\") ile yetki nedeniyle gizli değer ayrı gösterilir.", "Rol şablonu uygulanınca açıkça verilmiş izinler (cari / alış / satış görme, modül dışı izinler) korunur ve bildirilir.", "Üretim adımı sunucu denetimi cari tutar gizliliği açıkken maskeli okumaya döner (select=ek,iptal 42501 artık 'doğrulanamadı' vermez)."], degisen: [] },
  { surum: "1.744.936", tarih: "17.12.2026", eklenen: ["Maskeli okuma (045): `fis_listesi` → `rpc/fis_listesi_oku` (sayfalı), `muhasebe` → `rpc/muhasebe_oku`, `fis_defteri` → `rpc/fis_defteri_oku` (sunucu M7b1-fk; doğrudan okuma 42501).", "Tanımlar › Kullanıcılar: Yönetici olmayan kullanıcıya \"Cari tutarlarını görebilir\" kutusu (`yetkiler.fiyat.cariGor`; tek izin — planlardaki `gor.cari` aynı iznin adıdır, ayrı izin değildir; varsayılan kapalı)."], duzeltilen: ["Gizli kasa / banka hareketi, çek, fiş başlığı ve kalem fiyatı olan ekranlarda (Kasa & Banka, Çek & Senet, kasa hareketleri, muhasebe, fişler, finans raporu, kâr-zarar, gün sonu, mutabakat, sipariş ödeme özeti, sevkiyat, e-fatura, ürün kartı, veri denetimi, Excel yedeği) toplam / bakiye eksik veriden hesaplanmaz: \"gizli\" yazar. Gizli kayıtta düzenle / sil / çek işlemi / mutabakat gönderimi / fatura kesimi yerine neden gösterilir.", "Fiş defteri onarımı (077): maskeli kopyadan eksik alan tamamlamaz (gizli alanlar boş sayılıp sunucuya yazılmazdı; KR168 ile takılı bekleyen kayıt oluşurdu)."], degisen: [] },
  { surum: "1.744.935", tarih: "16.12.2026", eklenen: ["Cari hareketi maskeli okuma (045): sunucu M7b1-cari bayrağı açıkken `cari_hareketleri` doğrudan okuması 42501 alır → oturum boyunca `rpc/cari_hareketleri_oku` (yetkiye göre tutar / açıklama / ek mali alanları kaldırılmış, `gizli_alanlar` işaretli). Sıra istemcide tarih azalan, kimlik artan."], duzeltilen: ["Gizli tutar sıfır sayılıyordu (200 `cariBakiyeleri` `h.tutar || 0`): kapsamda bir gizli satır varsa bakiye GİZLİ işaretli döner; `bakiyeMetni`, `bakiyeAyir`, `bakiyeleriTopla`, `bakiyeYonu` işareti taşır. Bağlanan gösterimler: cari listesi özeti ve dip toplamı, ödeme formu bakiyesi (260), ana sayfa alacak / borç / bu ay tahsilat-ödeme ve son işlemler (110), cari raporu (262), cari kartı ekstresi koşan bakiye ve toplamlar (265), yazdırılan ekstre ve paylaşım özeti (275), Excel Cariler sayfası (093, bakiyeMetni üzerinden).", "Cari hareketi yükü (035): gizli açıklama yüke girmez (null gidip silmesin)."], degisen: [] },
  { surum: "1.744.934", tarih: "16.12.2026", eklenen: [], duzeltilen: ["Cari hareketi yükü (035): 933 tutarı yalnız yok / gizliyken yükten çıkarıyordu; gizli olmayan boş tutar (null / \"\") hâlâ 0 gidiyordu. Artık boş tutar null gider (sunucu car_yaz KR010 ile reddeder, satır değişmez); yalnız kullanıcının yazdığı sayı (0 dahil) aynen gider. Mali ek alanlar (birimFiyat, hamBirimFiyat, matrah, kdvOrani, kdvTutari, hesapTutar): yokken null ile tamamlanıyordu — artık yok / gizli → gönderilmez, null / \"\" → null; sunucunun gizli dediği şema dışı anahtar (ör. resmiTutar) da yazmaya girmez. 036: cari hareketi REST toplu yazımı tutarı null'la tamamlamaz."], degisen: [] },
  { surum: "1.744.933", tarih: "16.12.2026", eklenen: [], duzeltilen: ["Cari hareketi yükü (035 `cari_hareketleri.cikar`, 038 köprüsü ve 078 fiş kesme aynı satırı kullanır): `tutar` alanı okunmamış (undefined) ya da `gizliAlanlar` listesinde olduğunda `h.tutar || 0` ile AÇIK SIFIR gidiyordu (k11, 932: EKSIK yükü `tutar: 0`). Artık 036 `korunanAltSutun` kuralı: sütun yüke girmez; açık 0 → 0. Sunucu eksik tutarı KR010 ile durdurur, satır değişmez."], degisen: [] },
  { surum: "1.744.932", tarih: "16.12.2026", eklenen: [], duzeltilen: ["Yeni cihazdan ilk Tanımlar kaydı: okuma satırsız döndüğünde ilk oluşturma `resolution=merge-duplicates` (upsert) ile gidiyordu; sunucuda kayıt varsa onu bu cihazın kopyasıyla değiştiriyordu (k10 T-YENI, 931: kullanıcılar / yetkiler / ücret / marj kayboldu). Artık `resolution=ignore-duplicates`: kayıt varsa sunucu dokunmaz, cihaz yeniden okur; doğrulanamazsa değişiklik bekleyen defterde incelemede kalır."], degisen: [] },
  { surum: "1.744.931", tarih: "16.12.2026", eklenen: ["İnceleme şeridinde Tanımlar tabanı doğrulanamadı satırı: \"Sunucuyla yeniden karşılaştır\" / \"Sunucudakini al\"."], duzeltilen: ["Tanımlar okuması başarılı ama satırsız (`200 []`) dönünce yazma \"ilk kurulum\" sayılıp bu cihazın bütün yerel kopyası koşulsuz `POST merge-duplicates` ile gönderiliyordu: başka cihazda eklenen kullanıcı silindi, yetki / ara proses ücreti / fiyat grubu marjı geri döndü, yeni renk kayboldu (ölçüldü: test/inceleme/k10 T-BOS, T-BEK, 1.744.930, gerçek PG). 030 `tanimIlkYazmaSerbestMi`: satırsız yazma yalnız açılışta bulut boş + 090 kararı \"yeni\" + bilinen taban yok + satır bu cihazda hiç görülmemişse; aksi hâlde kalıcı ret `TABAN_DOGRULANAMADI` → bekleyen \"inceleme\", başarı bildirilmez."], degisen: [] },
  { surum: "1.744.930", tarih: "16.12.2026", eklenen: [], duzeltilen: ["Giriş açık firmada bulut `tanimlar` okuması başarılı ama BOŞ (`200 []`) dönünce açılış varsayılan tanımlara (girisAktifMi=false) düşüyor, uygulama girişsiz açılıyor ve açılış göçü bekleyen ürün değişikliğini oturumsuz gönderiyordu (test/inceleme/k8 M-BOS, 1.744.929). 090 `bosBulutTanimKarari`: yerel tanımlar giriş açık diyorsa yerel kopya yolu (giriş ekranı); yerel tanım okunamaz / bozuk ya da gerçek kullanıcı etiketli bekleyen demet varken yerel tanım yoksa giriş ekranı + yazma kapalı; yeni firma ve girişsiz firma değişmedi.", "Açılıştaki \"Fiş defterinden eksik alan onarımı\" günlüğü giriş beklenirken oturumsuz \"Bilinmeyen\" adıyla yazılıyordu: onarım (100) artık yazma kapısı açılınca çalışır."], degisen: ["030 yazma kapısı: yükleme sürerken giriş kararı bilinmiyorsa (tanımlar henüz okunmadı) kayıtlı jeton yazmayı AÇMAZ; yalnız girişsiz olduğu bilinen firmada açık."] },
  { surum: "1.744.929", tarih: "16.12.2026", eklenen: [], duzeltilen: [], degisen: ["YALNIZ YEREL (7-0b-1 kabul eksikleri, kurtarma kopyası sertleştirme): sahibi bilinmeyen eski kurtarma kopyası artık Yönetici'ye de kendiliğinden açılmaz; yalnız Tanımlar > Veri Yedekleme'deki açık kurtarma işlemiyle (uyarı, firma doğrulaması, gerekçe) geri yüklenebilir. Kopya ile sahiplik bilgisi cihaz deposunda tek işlemde saklanır; iki kayıt birbirini tutmazsa kopya gösterilmez, geri yüklenmez, silinmez. İndirilen kurtarma dosyasının güvenli saklanması sizin sorumluluğunuzdadır."] },
  { surum: "1.744.928", tarih: "16.12.2026", eklenen: [], duzeltilen: [], degisen: ["YALNIZ YEREL (7-0b-1 kabul eksikleri, kurtarma kopyası): yedekten geri yüklemeden önce mevcut hâlin kurtarma kopyası artık önce bilgisayarınıza dosya olarak indirilir ve kaydettiğinizi onaylamanız istenir; onaylamazsanız geri yükleme yapılmaz. Cihazdaki kopya yalnız onu oluşturan kullanıcıya görünür; işlem sonuçlandıktan sonra çıkışta, kullanıcı ya da firma değişiminde cihazdan silinir. Sonucu belirsizse ya da indirilmediyse sessizce silinmez: çıkışta sorulur. Cihaz deposu o an okunamazsa kopyaya ve sahiplik bilgisine dokunulmaz. İndirilen dosyanın güvenli saklanması sizin sorumluluğunuzdadır; uygulama onu silemez."] },
  { surum: "1.744.927", tarih: "16.12.2026", eklenen: [], duzeltilen: [], degisen: ["YALNIZ YEREL (7-0b-1 kabul eksikleri, günlük yedek): cihazda her gün kendiliğinden alınan yedekler artık kalıcı arşiv sayılmıyor. Çıkışta, başka kullanıcı ya da firmaya geçişte ve fiyat görme izni daraldığında eski günlük yedeklerin hepsi silinir; sonraki yedek o anki kullanıcının görebildiği veriden alınır. Gönderilmemiş kayıtlar ve sonucu belirsiz işlemler silinmez, sahibine bağlı kalır. Daha önce dışarı indirilmiş yedek dosyaları bu temizlikten etkilenmez."] },
  { surum: "1.744.926", tarih: "16.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (7-0b-1 kabul eksikleri): gönderilmemiş kayıtlar (ürün, sipariş, üretim, cari, çöp, onay, rezervasyon, tanımlar, onarım ve belirsiz fiş defterleri) kaydı yapan kullanıcıya bağlandı. Aynı cihazda başka kullanıcı girince bu kayıtlar sahibi adına ayrı tutulur: o oturumla gönderilmez, içeriği gösterilmez, yalnız sayısı bildirilir. Sahibi yeniden girince kayıtlar geri gelir ve onun oturumuyla, güncel yetkisiyle gönderilir. Bu sürümden önce oluşmuş ve sahibi bilinmeyen gönderilmemiş kayıt kimse adına gönderilmez (Yönetici ile ele alınmalı). Çıkışta gönderilmemiş kayıt varsa sayfa yeniden açılır."], duzeltilen: ["Çöpteki ürün kopyalarının fiyatı, fiyat görme izni olmayan kullanıcıya çöp ve arşiv okumasında görünüyordu (çöp kaydının gerçek biçiminde ürün iç içe duruyor; sunucu maskelemesi dış katmana bakıyordu) — sunucu paketi düzeltildi."] },
  { surum: "1.744.925", tarih: "15.12.2026", eklenen: [], duzeltilen: ["Giriş ekranında sayfa yenilenince önceki kullanıcının gönderilemeyen kaydı kayboluyordu (1.744.924'te de ölçüldü): oturumsuz açılış giriş ekranına düşünce yazma kapısı açık sayılıyor, dakikalık yeniden gönderme boş ürün listesini yerele yazıp bekleyen kaydı siliyordu — giriş ekranında yazma kapısı artık kapalı (100 `yazmaOturumu`, 090 giriş ipucu)", "Maskeli okuma işlevleri (urunler_oku, cop_oku, gunluk_oku, arsiv_oku) yazma kapısından muaf — giriş sonrası yüklemede reddedilip yerel kopyaya düşülüyordu (030)", "Oturumsuz okumanın yetki reddi maskeli yola geçirmiyor — bayrak kapalıyken davranış değişmesin (045)"], degisen: ["YALNIZ YEREL (7-0b-1 mali gizlilik ilk dilimi, sınama kopyası): fiyat okuma izni olmayan kullanıcıda ürün alış / satış fiyatları sunucunun maskeli okumasından gelir; gizli fiyat listede, katalogda ve Excel dışa aktarımında «gizli» yazar (0 ya da boş değil). Cihazdaki yerel ürün / çöp kopyası kullanıcıya bağlandı: başka kullanıcı açınca yeniden okunabilir kopya silinir, bekleyen yazmalar sahibine ayrılır, gösterilmez ve gönderilmez."] },
  { surum: "1.744.924", tarih: "15.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (7-0a tamamlama): sürümü bilinmeyen kayıtta yalnız değişen alanlar, dayanılan eski değerle gönderilir — başka cihazın arada değiştirdiği ad / fiyat bayat değerle ezilmez, çakışma olarak bildirilir; aynı içerik ikinci kez gönderilince sunucuda yan etki olmaz. Tanımlar tabanı bilinmeden yapılan kayıt artık «yazıldı» görünmez: farklar çakışma olarak sorulur, düzenleme bekletilir. Mali gizlilik etkinken yedekten geri yükleme, sıfırlama, arşiv dönüşü ve toplu silmeli yazma kapalıdır (bugün etkin değil)."], duzeltilen: [] },
  { surum: "1.744.923", tarih: "15.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (7-0a yazma koruması): ürün, cari ve üretim kayıtlarında okunmamış ya da gizli bildirilen fiyat / ücret alanları kayıtta artık 0 veya boş olarak gönderilmez; buluttaki değer korunur. Açıkça temizlenen değer (0 / boş) gönderilir. Sunucuda korumalı yazma işlevi yoksa eski yol çalışır. Sipariş kaleminin fiyatı ve tamir ücreti de aynı kuralla korunur; okumada gelen gizli alan listesi buluta yazılmaz."], duzeltilen: [] },
  { surum: "1.744.922", tarih: "14.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (yeni stok modeli A4 dilim 4 ekranları, kabul turu): Hakediş düzeltme önizlemesinde KESİN belgenin fiş bölümündeki bakiye satırları her satırda «Kesinleştirme anındaki bakiye · Genel / Resmi bakışı: …» diye yazılır; altına «Kesinleştirme anındaki bakiye kayıtlıdır ve sonradan değişmez; güncel bakiye değildir (güncel bakiye cari kartındadır)» notu eklendi. Taslak önizlemesindeki tahmini sonuç «Kesinleşince …» olarak kalır. Hesap ve kayıt değişmedi (sunucu aynı)."], duzeltilen: [] },
  { surum: "1.744.921", tarih: "14.12.2026", eklenen: ["YALNIZ YEREL (yeni stok modeli A4 dilim 4 ekranları): Stok (yeni model) içinde «Hakediş düzeltme» sekmesi (Hakediş düzeltme hazırla ya da Hakediş onayı + Ücret görme + Üretim / Cari görüntüleme). Kesin hakediş DEĞİŞMEZ; yanlışlık ayrı düzeltme belgesiyle giderilir: miktar eksi, fiyat eksi, fiyat artı (yalnız eksik birim ücret; yeni miktar yaratmaz) ve teslim geri alma (teslimin bütün kesin payları tek belgede; kesinleşince teslim de geri alınır). Tutarlar sunucuda hesaplanır, tahmini fark gösterilmez. Önizleme: kaynak hakediş (değişmez), kalemler, defter başına «Borç / Alacak yazılacak», cari bakiyesi ayrı bilgi satırı (hesaplanamıyorsa rakam yazılmaz; düzeltme yine kesinleşebilir), KDV hesaplanmıyor, ödeme / kasa yok. Son onay penceresi; gerekçeli red ve iptal. Teslim iptal talepleri listesi ve talebi reddetme. Malzeme hesabı › İşlem geri al: kesin hakedişe bağlı teslim reddedilince «İptal talebi aç» (Stok silme + Teslim Al) ve «Düzeltme hazırla» bağlantısı. Sonucu belirsiz işlem ayrı kayıtta saklanır; «Sonucu doğrula» aynı işlem kimliğini kullanır. Yetki düzenleyicisine «Hakediş düzeltme hazırla» anahtarı."], degisen: [], duzeltilen: [] },
  { surum: "1.744.920", tarih: "14.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (yeni stok modeli, hakediş onayı): önizlemede ve onay penceresinde miktarlar birimleriyle gösterilir (ör. «2 Çift»). Birim, sunucunun döndürdüğü, işçilik tesliminde sabitlenen birim kimliği ve adıdır; istemci ürün kartından birim tahmin etmez. Farklı birimler tek toplamda birleştirilmez: toplam satırı ve onay penceresi birim başına ayrı miktar yazar (ör. «4 Çift · 1 Koli»); birimi kayıtlı olmayan satırlar «birim yok» diye ayrı gösterilir. Birim ücreti «/ birim» ekiyle yazılır."], duzeltilen: [] },
  { surum: "1.744.919", tarih: "14.12.2026", eklenen: ["YALNIZ YEREL (yeni stok modeli A4 dilim 3 ekranları): Stok (yeni model) içinde «Hakediş onayı» sekmesi (Hakediş onayı + Ücret görme + Üretim / Cari görüntüleme; hiçbir modülde kaydetme gerekmez): onay bekleyen / gözden geçirme bekliyor / engelli grupları, önizleme (çalışan, çalışma dönemi, satırların miktarı, birim ücreti ve tutarı, toplam, defter, cari tarihi, «KDV hesaplanmıyor», ödeme şekli yok), son onay penceresi, zorunlu gerekçeli red. Onay çalışanın carisine tek alacak satırı yazar; ödeme, kasa ya da fatura oluşturmaz. «Değişti» taslak reddedilebilir, onaylanamaz. Sonucu belirsiz onay / red ayrı kayıtta saklanır; «Sonucu doğrula» aynı işlem kimliğini kullanır. Yetki düzenleyicisine «Hakediş onayı» anahtarı."], degisen: ["Tanımlar › İşçilik defteri: ayar kaydedilmemişse ya da tanınmıyorsa seçicide «— seçilmedi —» görünür ve uyarı çıkar (önceden «Genel» görünüyordu). Geçerli ayarlar değişmedi. Hakediş taslağında «Gözden geçirdim» artık her taslakta var (onay öncesi zorunlu adım); kesin / reddedilmiş taslak salt okunur gösterilir."], duzeltilen: [] },
  { surum: "1.744.918", tarih: "14.12.2026", eklenen: [], degisen: ["YALNIZ YEREL (yeni stok modeli, ortak cihaz gizliliği): sonucu belirsiz kalan işlem kayıtlarının sahibi artık hesabın değişmez kimliğiyle belirlenir (oturum jetonundaki hesap kimliği; firma için bağlı proje kimliği). E-posta, kullanıcı adı, firma adı ya da kodu değişse de kayıt aynı sahipte kalır; başka kullanıcıya geçmez."], duzeltilen: [] },
  { surum: "1.744.917", tarih: "14.12.2026", eklenen: ["YALNIZ YEREL (yeni stok modeli, ortak cihaz gizliliği): sonucu belirsiz kalan işlem kayıtları (stok fişi, tanım, ücret onayı, ücret yönetimi, hakediş taslağı ve sınıfı) artık firma ve oturum açan kullanıcıyla ayrı saklanır. Başka kullanıcının ya da firmanın kaydının içeriği gösterilmez, o oturumla gönderilmez, silinmez; sahibi oturum açınca kendi kaydını görür. Önceki sürümden kalan sahipsiz kayıtlar kimseye atanmaz ve silinmez; ekranda yalnız sayıları görünür."], degisen: [], duzeltilen: [] },
  { surum: "1.744.916", tarih: "14.12.2026", eklenen: ["YALNIZ YEREL (yeni stok modeli A4, kabul öncesi tur): ücret ve hakediş ekranlarında «Sonucu doğrula» yetki ya da sahiplik nedeniyle reddedilirse (sunucu artık kayıtlı sonucu döndürmeden önce güncel yetkiyi ve isteğin sahibini denetliyor) saklı işlem SİLİNMEZ; ekran «Doğrulanamadı — işlem yapılmış olabilir, saklı kayıt korunuyor» der ve yeni kimlikle yeniden göndermez. Yetki geri verilince aynı kimlikle doğrulanır."], degisen: [], duzeltilen: ["Doğrulamada yetki / sahiplik reddi saklı belirsiz kaydı silip «Kaydedilmedi» diyordu; artık kayıt korunur (hakediş, ücret önerileri, ücret tanımı / açık teslimler)."] },
  { surum: "1.744.915", tarih: "14.12.2026", eklenen: ["YALNIZ YEREL (yeni stok modeli A4 dilim 2 ekranları): Stok (yeni model) içinde iki ayrı sekme — «Hakediş taslağı» (hakedis.hazirla + Ücret görme: adaylar, miktar + birim, kaynak / ayrılmış / kalan tutar, önizleme, kısmi pay, kuruş kalanı «ücretsiz» sayılmaz, taslak ayrıntısı, çıkar, gözden geçirdim, gerekçeli iptal) ve «Ücretlendirme sınıfları» (hakedis.sinif_yonet: çalışan sınıfları, çoklu bölüm–proses bağları, doğrulama bekleyen kayıtlar; teslim anındaki bilgi ile bugünkü bilgi ayrı; maaşlı bölüm normalde teslim bağlamından, bağlam dışı seçim yalnız ayrı gerekçe ve izle). Yetki düzenleyicisine iki hakediş anahtarı. Taslak cari ya da mali fiş yazmaz. Sonucu belirsiz işlem iki ayrı kayıtta tutulur, sekmeler arası ezilmez."], degisen: [], duzeltilen: ["Sonucu belirsiz kayıt artık sekmeler arasında tek sıra veren tarayıcı veritabanında (IndexedDB) tutulur: iki sekmede aynı anda gönderilen iki işlemden yalnız biri gider (localStorage sekmeler arasında geç eşitlendiği için kilit tek başına yetmiyordu). Sunucu: hakediş ve sınıf yazma uçlarında yetki denetimi istek defterinden ÖNCE yapılır — yetkisiz kullanıcı başkasının istek kimliğiyle ilk sonucu alamaz; istek sonucu okuma ucu yalnız hakediş işlemlerini döndürür."] },
  { surum: "1.744.914", tarih: "14.12.2026", eklenen: ["YALNIZ YEREL (yeni stok modeli A4, E2–E4 son tamamlama): «Ücret tanımları»nda geçerlilik / ürün / proses / kişi süzgeçleri; çakışma panelinde teslim anındaki değer (çözümde kullanılır) ile adayın bugünkü durumu (yalnız bilgi) ayrı sütunlarda; ücreti açık teslimler ve işçilik kayıtlarında tamir / telafi işareti; yetki düzenleyicisinde ücret ekranları için Üretim ve Cari görüntüleme gerekliliği açıklandı. Sonucu belirsiz ücret işlemi çözülmeden başka bir ücret yazması gönderilmez ve saklı kaydı değiştirmez."], degisen: [], duzeltilen: [] },
  { surum: "1.744.913", tarih: "14.12.2026", eklenen: ["YALNIZ YEREL (yeni stok modeli A4, E2–E4): Stok (yeni model) içinde «Ücret tanımları» (geçerli + geçmiş, yeni / değiştir / gerekçeli kaldır, tanım geçmişi), «Ücreti açık teslimler» (tanımsız teslimi ücretle tamamla ya da ücretsiz doğrula; çakışmalı teslimi teslim anındaki adaylardan çöz) ve «İşçilik kayıtları» (salt okur). İşçilik listeleri ücret yetkisine ek olarak Üretim ve Cari görüntüleme ister. Sonucu belirsiz yazma aynı kimlikle doğrulanır; çevrimdışıyken gönderilmez."], degisen: ["Ücret tanımı kaldırma yetkisi tanımın türüne göre: ücretli → ücret tanımlama, ücretsiz → ücretsiz doğrulama; ikisinde de ücret görme. Değiştirme eski tanımın türünün yetkisini de ister. İşçilik listesi ve kayda dokunan yazmalar Üretim + Cari görüntülemesi olmadan hiç satır / işlem döndürmez (sunucu)."], duzeltilen: [] },
  { surum: "1.744.912", tarih: "14.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A4 1-E kapanış (model 2 dalı; canlıya / main'e girmez): yetki düzenleyicisinde ücret anahtarları (gor / tanimla / ucretsiz_dogrula / tamamla) ayrı kutular; Yönetici dışındaki kullanıcıya verilebilir. Sunucu kuralları değişmedi: tanımlama, tamamlama ve öneri onayı ücret görmeyi de ister.", "Ücret geçmişi: ücret görme tek başına yetmez — ücret tanımının geçmişi tanımlar görüntüleme (ürüne özelse + stok, kişiye özelse + cari), işçilik kaydının geçmişi üretim + cari görüntüleme ister. Geçmiş satırlı tanım listesi de aynı kuralla süzülür.", "Ücret önerileri: tarayıcı çevrimdışıyken onay ve «Sonucu doğrula» istek göndermez, yeni işlem kimliği üretmez; önceden belirsiz kalan işlem (kimlik + gövde) korunur, bağlantı dönünce aynı kimlikle doğrulanır."], degisen: [], duzeltilen: [] },
  { surum: "1.744.911", tarih: "13.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A4 1-E (model 2 dalı; canlıya / main'e girmez): «Ücret önerileri» sekmesi (E1). Öneriler sınıfa göre gruplu ve sayılı; ürün / proses adları yalnız sunucunun öneri listesinden. Tek öneri doğrulama paneli: eski kaynak, anahtar ve değer, ürün (ad + kimlik + birim), hedef proses / ara proses (ad + kimlik), birim ücret, para birimi TRY, kapsam (ürüne özel / genel, kişiden bağımsız), geçerlilik (sonraki teslimler). Üç doğrulama işareti + gerekçe; yalnız biçim farkıyla eşleşen öneride ayrıca açık biçim doğrulaması. Onay görülen içeriği aynen gönderir, sunucu farklıysa M2422 ile reddeder ve liste yeniden okunur. Yanıt gelmezse onaylar kilitlenir; «Sonucu doğrula» aynı işlem kimliği ve aynı içerikle gider (çift tanım yok)."], degisen: [], duzeltilen: [] },
  { surum: "1.744.910", tarih: "13.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3 15. tur (model 2 dalı; canlıya / main'e girmez): Teslim Al'da fire nedeni Tanımlar'daki FIRE türlü nedenlerden kimlikle seçilir, ek açıklama serbest; fire satırı neden seçilmeden gönderilmez.", "Malzeme hesabı: hurdanın akıbet hareketi (durum + gerekirse konum) ve hurda karşılığı telafi açma; İşi Ver'de iş türü normal / telafi / ara proses tamiri. Stoktaki (stoğa girmiş) mamulün tamiri bu turda desteklenmez ve açıkça reddedilir.", "Geri alma: başlatma, Teslim Al, iş verme iptali, telafi ve akıbet hareketi bağlı belgeleriyle birlikte, bağımlılık sırasıyla geri alınır; engel ve eksik yetki satırda görünür.", "Kullanıcı yetkilerine «Üretime başlat (yeni model)» anahtarı; malzeme hesabı kapanış reddinden (M2243) ilgili ihtiyaca İhtiyaçlar'da geçiş."], degisen: [], duzeltilen: ["Eski üretim listesi, sayaçlar, Proses Planlama kuyruğu, Atölye, Barkod, üretim raporu, finans WIP, üretim kartı ve dışa aktarım «Eksikle kapandı» üretimi kapalı sayar (açık iş gibi görünmez)."] },
  { surum: "1.744.909", tarih: "13.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3 14. tur (model 2 dalı; canlıya / main'e girmez): Teslim Al'da tüketim sabit reçeteden ÖNERİLİR ve alan öneriyle dolar; kullanıcı fiilî tüketimi düzeltebilir. Öneriden farklıysa o malzeme için gerekçe zorunlu; az kullanılan ustada kalır, fazla kullanım fire sayılmaz (fire ayrı alan). Öneri / fiilî / fire / gerekçe ayrı kaydedilir.", "Yeni «Malzeme hesabı» sekmesi: ustadan bağımsız iade (fiziksel dönüş açıkça onaylanır), ustadan ustaya aktarım, malzeme hesabını iş / adım / üretim düzeyinde kapatma ve yetkili kullanıcı için üretimi eksikle kapatma; üretim kapanışı ile malzeme hesabı kapanışı ayrı gösterilir. Kullanıcı yetkilerine «Eksikle kapat (yeni model)» anahtarı eklendi.", "İşi Ver'i geri alma: geri alınabilecek işlemler ve engelleri önceden nedeniyle görünür; geri alma stok silme yetkisi ister."], degisen: [], duzeltilen: [] },
  { surum: "1.744.908", tarih: "13.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3-E4 (model 2 dalı; canlıya / main'e girmez): yeni stok modülünde «Teslim Al» sekmesi. Açık iş seçilir; beden beden sağlam (kabul) ve hurda adedi girilir; tüketim sabit reçeteden sunucuda hesaplanır (elle girilmez), fazlası fire satırıyla.", "Teslim Al'da «Malzeme fiziksel olarak geri geldi» açıkça işaretlenmedikçe iade yazılmaz; işaretlenince miktar, depo ve hedef (aynı işe yeniden ayrılır / serbest stok) açıkça seçilir.", "Son adımda sağlam mamul stoğa girer: mamul varyantı kimlikle, depo açıkça seçilir; varyant yalnız kimlikli kapsamdan tek aday çıkınca kendiliğinden seçilir (emrin rengi kimliksizse seçilmez).", "Tüketim / fire / iade / mamul ve hurda tek işlemde; bağlı belgeler (TÜK / İAD / MAM) iş satırında ve hareketleriyle görünür. Kısmi teslimde ustada kalan malzeme ekranda satır satır gösterilir ve ustada kalır.", "Yetki düzenleyicisine «Teslim Al (yeni model)» anahtarı (uretim.teslim_al)."], degisen: ["Fason ustalar: Müşteri temel tipli cari de açıkça fason yapılabilir; cari kartı ve müşteri rolü değişmez.", "Hurda durumlarını yönetmek Tanımlar düzenleme yetkisi ister; stok düzenleme yetkisi tek başına yetmez.", "İşi Ver'de iptal düğmesi ve onay metni açık kalanın TAMAMININ iptal edildiğini açıkça söyler («Kalanın tamamını iptal et»).", "Hurda bedeninde mamul varyantı kendiliğinden yalnız kimlikli kapsamdan (emrin renk kimliği) tek aday çıkınca seçilir; renk yalnız adla yazılıysa seçilmez."], duzeltilen: [] },
  { surum: "1.744.907", tarih: "13.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3 12. tur (model 2 dalı; canlıya / main'e girmez): İşi Ver ekranındaki işler tablosunda «Kalanı iptal et»: işin teslim alınmamış kalanı gösterilir ve bu sayı sunucuya gider; arada teslim alındıysa sunucu reddeder ve liste yenilenir. İptal gerekçesi zorunlu. İptal depoya iade yazmaz — ustadaki malzeme ustada kalır (dönüş ayrı İade işlemiyle).", "Yeni «Üretim tanımları» sekmesi: Hurda durumları (ekle / düzenle / pasif yap / geçmiş; yetki tanımlar ya da stok düzenleme; etkin durum yoksa uyarı) ve Fason ustalar («Fasoncu» etiketli carilerin kontrollü ilk eşlemesi, elle fason ekleme / kaldırma, geçmiş; yetki cari düzenleme). Fason rolü cari kimliğiyle tutulur: kart etiketinin adı değişse de iş alma hakkı değişmez."], degisen: [], duzeltilen: [] },
  { surum: "1.744.906", tarih: "13.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3 11. tur (model 2 dalı; canlıya / main'e girmez): İşi Ver ekranında usta listesi sunucu kuralının aynısı — etkin Personel ve Fason cariler (fason, Tedarikçi olarak tanımlı olsa da) seçilebilir ve «fason» etiketiyle görünür; Müşteri, Tedarikçi ve Her İkisi tek başına listede yok. Var olan işlerde ustanın rolü işe yazıldığı gibi gösterilir. Kullanıcı yetkilerine «Hurda telafisi (yeni model)» anahtarı eklendi."], degisen: ["1.744.905'teki «yalnız Personel (ya da Her İkisi)» kuralı değişti: iş etkin Personel ya da Fason cariye verilir; Her İkisi (müşteri + tedarikçi) artık tek başına iş almaz.", "Hurdada serbest metin akıbet yerine durum tanımı + (gerekiyorsa) konum deposu seçilir; akıbet değişiklikleri ayrı hareket olarak eklenir."], duzeltilen: [] },
  { surum: "1.744.905", tarih: "13.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3-E3 (model 2 dalı; canlıya / main'e girmez): ürün kartında bağlı ara proses için «malzeme gerektirmez» işareti; satırı da işareti de olmayan ara proses reçeteyi TASLAK yapar (üretimde kullanılamaz).", "Yeni stok modülünde «İşi Ver» sekmesi: başlatılmış üretimin adımı, usta (yalnız etkin Personel carisi; aynı adlı iki kayıt kimlikle ayrılır) ve iş adedi kimlikle seçilir; dağıtılabilir adet açık gösterilir.", "İşi Ver malzeme tablosu: reçete ihtiyacı, işe ayrılan (depo depo), ustaya verilen (ayrılandan / fazla ayrı) ve ustada kalan ayrı sütunlarda; depo başına bu işe ayrılan / depoda / başka işlere ayrılmış / serbest.", "Fazla malzeme yalnız aynı deponun serbest stoğundan ve gerekçeyle verilir; başka işin ayrılmışı kullanılmaz (yetkili devir gerekir), başka depodan kendiliğinden düşülmez.", "Verilen işlerin UST belgeleri ve bağlı hareketleri (depodan çıkış + usta defteri, fazla gerekçesi) ekranda; açık işe ek malzeme verilebilir.", "Yetki düzenleyicisine «İşi Ver (yeni model)» anahtarı (uretim.malzeme_ver)."], degisen: ["Yeni stok modelinde iş yalnız Personel (ya da Her İkisi) carisine verilir; tedarikçi / müşteri carisi sunucuda reddedilir.", "Satırı olmayan ara proses artık kendiliğinden malzemesiz sayılmaz.", "Model 1 reçete onayını koruyan kimlik eki yalnız satırın adıyla bulunan aynı tek varyantı gösteriyorsa geçerli; başka varyanta yönlendiren ek onayı korumaz."], duzeltilen: [] },
  { surum: "1.744.904", tarih: "12.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3-R2 (model 2 dalı; canlıya / main'e girmez): ürün kartında yeni reçete satırının prosesi ve birim kaydı listeden kimlikle seçilir; kart grubunun proses seçicisi de kimlikle yazar. Kayıtta addan kimlik bulma kaldırıldı (yalnız bayat kimlik silinir).", "Modelhane reçetesinde satır başına proses ve birim kimliği seçimi ve 'Reçete kimliklerini sunucuda denetle' (ürün kartıyla aynı sunucu kuralı).", "Eksik kimlikli reçete TASLAK olarak gösterilir; doğrulanmış sayılmaz, üretimde kullanılamaz.", "Üretime başlat önizlemesinde ara proses ve malzemesiz adım (nedeniyle) görünür.", "Ara proses bağı asıl prosesin kimliğiyle kaydedilir.", "Model 1 reçete onayı yalnız kimlik eki yüzünden 'değişti'ye düşmez (gerçek içerik değişikliğinde yine onay ister).", "Reçetedeki birim kaydı seçicileri stok modelinin birim tablosundan gelir (sunucunun denetlediği kayıtlar).", "Hammaddesiz (malzemesiz) proses ve Modelhane satırının hammadde rengi kayıttan, kimlikle seçilir.", "Ürün kartında stok modeli açıkken eksik kimlikler 'reçete TASLAK' kutusunda sayılır.", "Kutu rengi seçicisi (sipariş kalemi + üretim kartı) renk kaydının kimliğini yazar; aynı adlı iki renk kaydı ayrı seçenektir; kutu seçenek kısıtı (ambalajSecenekleri) üretim kartında da uygulanır."], degisen: ["Yeni stok modelinde malzemeli adım tüketim satırı olmadan teslim edilemez; tüketimsiz teslim yalnız malzemesiz adımda."], duzeltilen: [] },
  { surum: "1.744.903", tarih: "12.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3-R (model 2 dalı; canlıya / main'e girmez): Reçete doğrulama sekmesi — reçetenin boş proses / birim / renk / ölçü kimlikleri sizin seçiminizle bir kez yazılır ve sürüm doğrulanır; aynı sürüm sonraki üretimlerde yeniden onay istemez.", "Üretime başlat: adımlar ve ihtiyaçlar doğrulanmış reçeteden ve emrin beden adetlerinden sunucuda hesaplanır (katsayı × adet × birim katsayısı); yalnız depo depo ayırma girilir. Hesap bayatlarsa başlatma durur, ekran yeniden okur."], duzeltilen: [], degisen: ["Ürün kartı reçete kaydı: değişen satırda proses kimliği adı aynı tek kayıttan damgalanır; birim adı değişince birim kimliği silinir (yeniden doğrulanır)."] },
  { surum: "1.744.902", tarih: "12.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3-E2 (model 2 dalı; canlıya / main'e girmez): Üretime başlat sekmesi — başlatılabilirlik ön bilgisi (son kararı sunucu verir), adımlar Tanımlar proses kimliğiyle, ihtiyaçlar ürün + varyant kimliğiyle; reçete yalnız başvuru olarak görünür (adla kendiliğinden eşleme yok); her ihtiyaçta depo depo ayırma (varsayılan depo yalnız işaretli), yolda ve eksik önizlemesi, onay özeti; başlatma tek işlem, yanıt kaybında aynı istek doğrulanır / yeniden gönderilir.", "YALNIZ YEREL — İhtiyaçlar sekmesinde eşlemesi bayatlamış alış kaleminin yolda bağı için ayrı işlem: yalnız seçilen bağın kalanının tamamı çözülür (gerekçe zorunlu, ayrı YCZ belgesi); kabul, diğer bağlar ve stok değişmez."], duzeltilen: [], degisen: [] },
  { surum: "1.744.901", tarih: "12.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A3-E1 (model 2 dalı; canlıya / main'e girmez): İhtiyaçlar (ayırma) sekmesi — ihtiyaç kimliğiyle açılır; depo depo ayırma ve çözme (varsayılan depo yalnız işaretli, miktar kullanıcıdan), devir (ayrı yetki, neden zorunlu), ayrılmış mal transferi (ayrı düğme), yolda bağı çözme ve alışa bağlama, bağlı fişler ve geri alma. Alış kalemi eşlemesi açık yolda bağı yüzünden reddedilince (M2113) bağ çözme aynı formun altında açılır."], duzeltilen: [], degisen: [] },
  { surum: "1.744.900", tarih: "12.12.2026", eklenen: ["YALNIZ YEREL — yeni stok modeli A1-E ekranları (model 2 dalı; canlıya / main'e girmez): giriş / çıkış / transfer fişi (kimlikli renk × ölçü matrisi, izinli birim, şimdi → sonra bakiye önizlemesi), fişler + ayrıntı + geri alma, depo bakiyesi, tanımlar. Sonucu belirsiz işlem istek kimliği ve gövdesiyle saklanır; sayfa yenilense de doğrulanır, yeni kimlikle tekrar gönderilmez. Ret iletisi sunucu metni + kod."], duzeltilen: [], degisen: [] },
  { surum: "1.744.485", tarih: "10.12.2026", eklenen: [], duzeltilen: ["Teslim formu: \"artan\" kutusu verilen − reçete farkıyla önceden doluyordu; dokunulmadan \"Teslim Al\" denince fark fiziksel iade olmadan stoğa \"-İade\" girişi oluyordu (denetim 467 H3). Kutu artık boş başlar; fark yanında öneri olarak görünür (`data-iade-oneri`, kısmi teslimde \"(kısmi)\"), yalnız \"uygula\" ile ya da elle yazılınca girer. İlk kısmi teslimde ustada kalan malzeme kendiliğinden iade sayılmaz.", "Sonraki teslimde girilen artan iadesi doğrudan rezervasyona dönüyordu (483'te belgeli sınır — artan önceden dolmayınca olağan akış): iade artık siparişin önceki teslimlerinde rezervasyonu aşan tüketime de mahsup edilir (020 `oncekiRezervasyonsuzHesapla`: net çıkış − rezervasyonun tüketileni). Sunucu paketi 205 (204'ün yerine) aynı hesabı denetler."], degisen: ["Kullanıcı kararı (10 Aralık): artan yalnız öneri; 6 Eylül'deki \"otomatik getirsin\" ön doldurması kaldırıldı. 1.744.483 / 484 derlendi, yayınlanmadı (terk); geri dönüş 1.744.486 = 467 kodu. 204 tek başına kurulmaz (205 onun yerine)."] },
  { surum: "1.744.483", tarih: "10.12.2026", eklenen: [], duzeltilen: ["İşi Ver: beden kutusu değiştirilince adetler metin olarak birleşiyordu (\"4\" + \"2\" → \"042\"); reçeteye göre beklenen ve verilen deri 3 m yerine 21 m yazılıyor, ilk teslimde stok eksiye düşüyordu. Beden adetleri artık hesaba girmeden sayıya çevriliyor; boş / sıfır kutu o bedeni vermiyor, ondalık kabul ediliyor. Elle fazla malzeme verme (reçeteden fazla) aynen açık.", "Teslimde artan malzeme iadesi: rezervasyonu aşan tüketim aynı teslimde geri geldiyse iade önce o kısma sayılıyor (rezervasyona yazılmıyor). Önceden emir bitince rezervasyonda geri gelen miktar kadar hayalet \"ayrılmış\" kalıyor, serbest stok eksik görünüyordu. Sunucu paketi 204 aynı hesabı denetler.", "Teslim geri alma: rezervasyon iadesi satır sırasına bağlıydı (çıkış önce işlenirse iade rezervasyonu yeniden tutuyordu); artık ürün/renk/beden başına net hesap."], degisen: [] },
  { surum: "1.744.467", tarih: "10.12.2026", eklenen: [], duzeltilen: [], degisen: ["Birleşik son aday: açılış giriş kapısı (1.744.451 kodu, PR #424 baş 2a533fb) + renk açı fotoğrafları ve üretim silme koruması (birleşik 1.744.435 kodu, PR #423 baş 01ebd06) tek sürümde, main 3d63b45 üzerine. Kod değişikliği yok: iki dalın kaynak birleşmesi (kod dosyalarında çakışma çıkmadı). 435 / 436 / 451 / 452 derlendi, yayınlanmadı (terk); geri dönüş 1.744.468 = 370 kodu."] },
  { surum: "1.744.451", tarih: "10.12.2026", eklenen: ["Açılış giriş kapısı (100 `girisKarariBekliyor`, `[data-acilis-kapisi]`): yükleme sürerken, giriş açık firmada sahte `test-modu` oturumu kalkana / kayıtlı oturum denetlenene (`oturumDenetlendi`) / bulut ön girişi eşleşene kadar ve girişsiz firmada sahte oturum kurulana kadar yalnız \"Yükleniyor\" (menü, modül, demo şeridi yok; çevrimdışı kilit kapı ekranında da çizilir)."], degisen: ["Site yoklaması (266 `useSiteBildirimleri`, `site_talepleri` + `rpc/site_kayit_listesi`) yükleme bitip giriş gerekmiyorsa ya da gerçek kullanıcı girince başlar (önce App açılır açılmaz).", "030 yazma kapısı: açılış giriş gerektiğini bildirdiyse (`_girisAktifIpucu === true`) yükleme sürerken (\"bilinmiyor\") kayıtlı bulut jetonu yazmayı AÇMAZ; engellenen açılış yazması bekleyen kayıt defterine düşer, oturum doğrulanınca gönderilir. Girişsiz firma ve tanımlar okunmadan önceki yazma değişmedi."], duzeltilen: ["Açılışta menüler yükleme boyunca görünüp ardından giriş ekranı geliyordu; kayıtlı oturumla açılışta giriş ekranı ~0,1 sn yanıp sönüyordu (oturum geri yüklemesi efektte, bir çizim sonra).", "12 saati dolmuş oturumla açılışta (birazdan şifre sorulacak) açılış göçü `tanimlar`ı, bağlantı hatasında `urunler` / `cariler`i giriş ekranından önce gönderiyordu (test/inceleme/acilis-giris-451)."] },
  { surum: "1.744.435", tarih: "10.12.2026", eklenen: [], degisen: ["Birleşik aday: renk açı fotoğrafları (1.744.417 kodu, PR #421 baş 46f8bd4) + üretim silme koruması (1.744.433 kodu + 10 Aralık ekran metni düzeltmesi, PR #422 baş 13ab89f) tek sürümde; 417 / 418 / 433 / 434 derlendi, yayınlanmadı (terk). Üretim silme ekran metinleri 9 Aralık kararına göre: \"Teslimi geri al\" onayı \"Teslim geri alınır. Üretimi silmek için kalan tüm teslimlerin geri alınması ve açık işlerin iptal edilmesi gerekir.\"; teslim engeli silme yolunu yazar (Teslimi geri al → İş vermeyi iptal et); önceden geri alınmış teslimin iptal fişi silmeyi engellemez (sunucu 199 işaretli sürüm)."], duzeltilen: [] },
  { surum: "1.744.433", tarih: "09.12.2026", eklenen: ["076 `uretimSilmeEngeli` (saf): gerçek firmada teslim izi (tamamlanmış adım / atama, stoğa eklenmiş mamul, üretim kimliğini taşıyan her stok / cari hareketi) → tur \"teslim\"; verilmiş iş (adım verildiMi ya da atama) → tur \"isVerildi\"; demo → engel yok. `uretimSil` başında kapı (kart, 075 onay yolu); 310 silme paneli engel varken nedeni ve yapılacağı yazar. \"Üretimi sil\" `kullaniciYetkisiVar(uretim, silme)` ile çizilir. 310 \"Teslimi geri al\" (iki yer) ve \"Bu Ara Prosesi Geri Al\" onay panelli (ONAY_HAZIR_MS). 078 `planKaydiHataMetni` KR158 / KR159 iletisini kesmeden gösterir. Sunucu: stok-v2/guvenlik/199 (a_uretim_hareketli_silme_koru, KR158 / KR159, JWT yok muaf) + geri al."], degisen: [], duzeltilen: [] },
  { surum: "1.744.417", tarih: "09.12.2026", eklenen: ["Renk açı fotoğrafları (116): sonucu belirsiz eklemeler pencerede \"bekleyen kart\" olarak görünür (Yeniden gönder — aynı kimlik, çift kayıt yok — ve Vazgeç); belirsiz silmede kart işaretli kalır. Belirsiz yazmalar arka planda aralıklarla (ve her liste okumasında) sunucudan yeniden denetlenir; geciken işlem tamamlanınca ekran düzelir ve iletiyle bildirilir."], degisen: ["1.744.401 yayınlanmadı (derlenmiş terk); bu sürüm onun yerine. Doğrulama okuması yalnız OLUMLU sonucu kanıtlar: eklemede satır varsa kaydedildi, silmede satır yoksa silindi. Satır yoksa (ekleme) / varsa (silme) artık \"ulaşmadı / kaydedilmedi (doğrulandı)\" DENMEZ — ilk istek sunucuda kilit beklerken okuma önce dönebilir (ölçüldü); \"şu an görünmüyor / görünüyor — sonuç belirsiz\" yazılır. Kesin ret yalnız sunucunun kodlu yanıtı."], duzeltilen: ["401: ilk yazma sunucuda beklerken doğrulama okuması önce dönünce ekleme \"sunucuya ulaşmadı … kaydedilmedi\", silme \"sunucuda duruyor (doğrulandı)\" diyordu; işlem az sonra tamamlanıyordu."] },
  { surum: "1.744.401", tarih: "09.12.2026", eklenen: [], degisen: ["Renk açı fotoğrafları (116), inceleme #421 sonrası: 1.744.385 yayınlanmadı (derlenmiş terk); bu sürüm onun yerine. Yanıt kaybında (ağ hatası / ağ geçidi 5xx) ekleme ve silmenin sonucu satır kimliğiyle sunucudan okunur: varsa \"kaydedildi / silindi (sunucudan doğrulandı)\", yoksa \"kaydedilmedi / silinmedi (doğrulandı)\", okuma da düşerse \"sonuç belirsiz\" — kesin başarısızlık denmez. Yeniden deneme aynı kimliği gönderir; birincil anahtar çakışması \"aynı ad\" sanılmaz, satır bizimse başarı sayılır. Silmede sunucu 0 satır döndürürse fotoğraf sunucuda yok sayılır (bilgi, hata değil). Açı penceresi her açılışta listeyi sunucudan yeniden okur. Sunucu dosyası urun-renk-gorselleri.sql: authenticated / service_role yalnız select-insert-update-delete (TRUNCATE / REFERENCES / TRIGGER açıkça alınır)."], duzeltilen: ["Yanıt kaybında ekleme / silme sunucuda olduğu hâlde \"kaydedilmedi\" ya da \"aynı adlı açı var\" yazıyordu (385, ölçüldü)."] },
  { surum: "1.744.385", tarih: "09.12.2026", eklenen: ["Renk açı fotoğrafları (116): ayrı tablo `urun_renk_gorselleri` (urun-renk-gorselleri.sql; renk başına en fazla 5, aynı ad bir kez, yetki stok modülü — sunucu kuralı). Kartta renk satırında kamera düğmesi + pencere (ana fotoğraf + açılar, büyük görüntüleyici, Galeriden / Fotoğraf Çek, onaylı sil); katalog detayında açı şeridi. Liste kart / katalog açılınca okunur, görseller yalnız gösterilen rengin; yerel depoya yazılmaz. Yazma sunucu önce (onay gelmeden ekrana yansımaz, bekleyen deftere düşmez). Tablo yoksa özellik kapalı + sebep."], duzeltilen: [], degisen: [] },
  { surum: "1.744.370", tarih: "09.12.2026", eklenen: ["Ürüne `tedarikciKodu` alanı (sütun yok, `ek` içinde — 035 semaDisiAlanlar; SQL gerekmez). Ürün kartı (iki düzen) ve yeni ürün formunda kutu; tedarikçi seçilmeden pasif, tedarikçi değişince boşalır; kodsuz kart alanı hiç taşımaz. 060 `tedarikciKoduAlis(urun, cariId)` yalnız alımın carisi kartın tedarikçisiyse kodu verir, `TedarikciKoduRozeti` gösterir: alış siparişi (giriş + satır), cariden alış fişi (giriş + satır), alış sipariş kartı, hammadde satın alma paneli. Arama havuzları (005 aramalı ürün seçici, 152 stok listesi, 255 fiş datalist etiketi) tedarikçi kodunu da tarar. Bağımsız Stok Girişi / Çıkışı ürün seçimi açılır listeden aramalı ürün seçiciye geçti (`data-stok-giris-urun` artık arama kutusu; sınama yardımcısı ortak.js `stokGirisUrunSec`)."], degisen: ["Bağımsız Stok Girişi / Çıkışı ürün seçimi açılır listeden aramalı seçiciye."], duzeltilen: [] },
  { surum: "1.744.356", tarih: "09.12.2026", eklenen: ["Genel aramalı açılır liste (005 `AramaliAcilirListe`): kapalıyken seçili değeri gösteren düğme, açılınca listenin içinde arama kutusu, başı eşleşen önce; ok tuşları / Enter / Esc; seçim varken boş seçenek (seçimi kaldır)."], degisen: ["Yeni Reçete Satırı Ekle: hammadde rengi eşleştirme (pozisyonlu ve tek renk) ile \"Hepsi →\" listesi SuzulenSelect (ayrı \"ara…\" kutusu + <select>) yerine aramalı liste — 160. Reçete şablonu (`data-recete-sablon-sec`) ve Başka stoktan reçete çek (`data-recete-kopya-kaynak`) listeleri de aramalı liste; seçenek etiketleri ve uygulanan değer aynı. Reçete kartındaki \"Seçin…\" (renk ata) listesi bu sürümde değişmedi.", "Birleşik aday: 1.744.329 (bekleyen kart bölünmesi) + aramalı listeler. Aramalı listeler önce main'den (317) 1.744.342 olarak derlendi; 329'u içermediği ve commit'li olduğu için (yap.sh) aynı numarayla yeniden derlenmedi, 342 terk, yeni numara 356 (yirmi altıncı düzen)."], duzeltilen: [] },
  { surum: "1.744.329", tarih: "09.12.2026", eklenen: [], duzeltilen: ["Kopyada pozisyonu açılamayan kartın bekleyen hâli yeni bir `kartId` (uid) alıyordu; renk seçilince \"2. Renk\" satırları kaynakta aynı kart olan Deri'nin yanına değil AYRI bir karta yazılıyordu (145 `receteGrupla` eklemeId + hammadde + proses). Artık `kartId` = kaynak kartın hedefteki eklemeId'si (055 `stoktanReceteKopyala` `kartBilgisi` → `birlestir`), aynı kaynak kartının açılamayan pozisyonları TEK bekleyende (`ornek` birleşik), bekleyenin kendi kimliği `id` (055 `receteBekleyenKimligi`; eski kayıtta kartId) — 160 sil / çözüldü / anahtar bununla. Her kartId eşleşmesi hammadde + prosesle birlikte (055 `receteBekleyenKartSatiriMi`, `receteBekleyenYeri`, `receteBekleyenKaynakSirasi`); açılan satır hammadde / prosesi karttan tamamlar (`receteBekleyenRenkSatirlari`). Şablon yolu değişmedi (her satır kendi kartı).", "Aynı hammadde + proses + pozisyonlu iki ayrı kullanım (ayrı ekleme) hiçbir renkte eşleşmezse ikincisi \"zaten bekliyor\" sayılıp düşüyordu (anahtar kümesi); artık açık bekleyenler SAYIYLA tutulur (yeniden çekmede yine çoğalmaz). Kaynak sırasında (`kaynakSira`) eşleşmeyen kartın hedefteki kimliği bekleyenin kartId'si yazılır: aynı hammaddenin ikinci kullanımının bekleyeni, ilki çözüldükten sonra onun ARKASINDA durur (hammadde tekrarlandığından kimliksiz bağ kurulamıyordu)."], degisen: [] },
  { surum: "1.744.317", tarih: "09.12.2026", eklenen: [], duzeltilen: ["Eşleşme bekleyen (turuncu) kart proses grubunun SONUNA çiziliyordu (160'ta gerçek kartlardan sonra ayrı döngü); artık kaynaktaki yerinde: kayıtta `kaynakSira` + `kaynakYer` (055 `receteEslesmeBekleyenEkle`), yer 055 `receteBekleyenYeri` (önce kimlikle, sonra hammaddeyle bağ; öncekilerin sonuncusunun arkası, yoksa sonrakilerin ilkinin önü). Renk seçilince açılan satırlar sona değil kartın yerine yazılır (152 `receteGrubuGuncelle` `onceId`). Sırası kayıtlı olmayan eski kart: yalnız KESİNSE kaynak reçeteden (055 `receteBekleyenKaynakSirasi`): kaynak adıyla tek ürün, kaynakta tek karşılık, komşular hammadde + açıklama + miktar imzasıyla iki reçetede de tek ve aynı sırada, hedefte bitişik; aksi her durumda (kaynak yok/çok, imza tekrarı, sıra değişmiş, komşu düzenlenmiş) grubun sonu (306 davranışı)."], degisen: [] },
  { surum: "1.744.306", tarih: "08.12.2026", eklenen: [], duzeltilen: [], degisen: ["Başka stoktan reçete çekme ürüne özel proses sırasını (`receteProsesSirasiOverride`, hedefte yoksa BÜTÜN olarak; varsa hedefinki korunur) ve ara proses carisini (`araProsesCariOverride`, hedefte o ara proses için cari yoksa) de taşır (055 `stoktanReceteKopyala`). Şablon taşımaz."] },
  { surum: "1.744.305", tarih: "08.12.2026", eklenen: [], duzeltilen: [], degisen: ["Kopya / şablonda hiçbir renkte eşleşmeyen kart artık üstteki turuncu şeritte değil, yeni renkteki gibi KENDİ PROSESİNDE turuncu \"eşleştir…\" kart: hedefin her rengi boş, renk seçilince o rengin satırları kartın kimliğiyle açılır (055 `receteBekleyenRenkSatirlari`, kayıt `receteEslesmeBekleyen` öğesinde `kartId` + `ornek`); kart, örnekteki her pozisyon reçetede bir renkte açılınca listeden düşer (055 `receteBekleyenCozulduMu`), kalan renkler gerçek kartta turuncu kalır. Kartın prosesi satırsız da olsa grup olarak görünür (160). Reçeteye yer tutucu satır yazılmaz (KR098)."] },
  { surum: "1.744.304", tarih: "08.12.2026", eklenen: ["Reçetede hiçbir renkte eşleşmeyen malzeme listesi: kopya / şablondan gelip ürünün hiçbir renginde rengi çözülemeyen hammadde `receteEslesmeBekleyen` alanına yazılır, reçete sekmesinde turuncu şeritte görünür ve onayı durdurur (055 `receteEslesmeBekleyenleri`, 160)."], degisen: ["Reçete kartında proses numarası reçetedeki yeri (1, 2, 3 …); önceden `sira + 1` (Tanımlar'daki genel sıra) gösterildiği için bu üründe olmayan prosesler sayılıp atlıyordu (27162 D: 1, 2, 5, 7, 8). Numara elle değiştirilince proses o yere taşınır, yalnız yeri değişen proseslere tam sayı ürüne özel sıra yazılır (145 `receteProsesYerineTasi`, 160); önceden yazılan sayı doğrudan sıra oluyordu ve iki proses aynı numarayı gösterebiliyordu.", "Şablon oluşturma kullanım başına gruplar (ekleme + hammadde + renk + proses + açıklama); açıklama (Yüz / Astar) şablona taşınır, pozisyon 1 satırında da korunur (055 `recetedenSablonSatirlari`, `sablonSatirAciklamasi`).", "Şablon işçiliği ve başka stoktan çekme hammaddesiz prosesleri (`receteEkProsesler`) de taşır (055 `receteEkProsesBirlestir`)."], duzeltilen: ["Yeni renge kopyada aynı hammaddenin 2. / 3. kullanımı \"zaten var\" sayılıp düşüyordu (055 `grupYeniRenkSatirlari` denetim (a) yalnız renk renk bölünmüş kullanımda).", "Başka stoktan çekme ve şablon uygulamada \"hedefte zaten var\" denetimi birebir (055 `receteBirebirEslestirici`): hedefte 1 Toka varken kaynaktaki 3 Toka'nın hepsi atlanıyordu."] },
  { surum: "1.744.293", tarih: "07.12.2026", eklenen: ["İş verme iptali sunucu işlevi `is_verme_iptal` (196) ile TEK işlem: istemci yalnız emir / adım / atama kimliği + ekranda görülen hâli (miktar, personel, tamir) gönderir; değişikliği sunucu hesaplar — 081 `isVermeIptalGonder`, 100 `isVermeIptalSunucuYolu`.", "Başarıda ekran, fark tabanı ve kayıt sürümü sunucu satırından kurulur (100 `isVermeSunucuHaliniUygula`); iyimser yerel değişiklik ve bekleyen kayıt defteri yazması yok.", "Belirsiz sonuçta (ağ / 502-504) aynı istek kimliğiyle bir kez yeniden gönderim (030 `atomikRpc` listesine `is_verme_iptal`), sonra sunucu okuması; okunamazsa \"sonuç BİLİNMİYOR\" + salt okur izleyici (kendiliğinden yeniden gönderim yok)."], degisen: ["Bulut açıkken iş verme iptali için üretim modülünde kaydetme yetkisi gerekir (sunucu `stk_yetki`); önceki alt_yaz yolu stok / fiş / cari yetkisini de kabul ediyordu."], duzeltilen: ["İş verme iptali iki ayrı yazmaydı (emir PATCH + atama alt_yaz): ikincisi kalıcı retle dönerse emir \"verilmedi\", atama sunucuda kalıyordu (195 §5 YARIM, ölçüldü).", "İptal edilen atamayı bayat bir cihaz teslim alınca alt_yaz onu teslimli olarak geri ekliyordu (196 T10 önce ölçümü) — sunucu KR156 ile reddediyor."] },
  { surum: "1.744.292", tarih: "07.12.2026", eklenen: ["Üretim kartı: \"İş vermeyi iptal et\" onayı (personel, proses, miktar / beden, kalkacak malzeme kaydı, önceki kısmi teslimde düşülmüş malzemenin geri dönmeyeceği notu) — 310, 081 `isVermeIptalOzeti`.", "İş verme iptali sunucudan doğrulanır (081 `isVermeSunucuDurumu`: atama satırı yok + adım verilmedi); günlükte `uretim` kapsamında emir / atama kimliği, personel, miktar ve sonuç (tamam / yazilamadi / yarim / dogrulanamadi).", "İptal yazılamadıysa ya da yarım kaldıysa sunucu 15 sn arayla 15 dk okunur (081 `isVermeSonradanIzle`): bekleyen kayıt gidip iptal tamamlanınca günlüğe \"sonradan tamamlandı\" (ilk sonuç ve hatasıyla) ve ekrana bildirim; süre dolunca hâlâ yarımsa bu da yazılır. Bağlantısızken düşen ilk günlük satırının yerini tutar."], degisen: ["Teslim geri alma düğmesinin adı \"Teslimi geri al\", iş verme geri alma düğmesinin adı \"İş vermeyi iptal et\" (eskiden ikisi de \"Geri Al\").", "Aynı emirde bir geri alma sürerken ikincisi başlamaz (100 `geriAlIslemdeRef`, 310 kart kilidi + 1,2 sn sakin süre); teslim geri alma kilidi üretim / stok / cari yazması bitene kadar sürer."], duzeltilen: ["I3 atama kaybı (193 / 194): teslim geri alınınca aynı satırda aynı adla beliren iş verme geri alma düğmesine ikinci dokunuş (150 ms / 900 ms / 3 sn çift dokunuş dahil) onaysız, günlüksüz atamayı siliyordu.", "İş verme iptali yazılamayınca da \"atama geri alındı\" diyordu; atama sunucuda kalıcı retle duruyorken emir \"verilmedi\" olabiliyordu (yarım kayıt, 195) — artık açıkça YARIM denir ve günlüğe yazılır."] },
  { surum: "1.744.283", tarih: "07.12.2026", eklenen: [], degisen: [], duzeltilen: ["İşlem tanıma (078 `fisParmakIzi`) kalıcı iş kimliklerini siliyordu: `uid()` biçimli ve UUID her değer \"*\" oluyordu — cari, ürün, varyant, kasa / banka hesabı, sipariş, kalem, atama kimlikleri de. Sonucu belirsiz A işlemi varken aynı tutarlı B işlemi (başka müşteri / hesap / ürün kimliği) aynı iz çıkıyor, B'nin kimliği A'nınkiyle değiştiriliyordu; sunucu aynı kimlikte içeriğe bakmadan A'nın fişini döndürdüğü için B yazılmıyor, ekran \"kaydedildi — <A'nın fiş no>\" diyor; A'nın girdisi tükendiği için A'nın gerçek yeniden denemesi yeni kimlikle ikinci kayıt açıyordu (gerçek PG + ekran, cari kartı Alış fişi: claude-parmak-farkli-islem 274'te 7 FAIL). İz artık yalnız bu gönderimde üretilen değerleri dışarıda bırakıyor (`istek`, zaman damgası, hareket satırlarının kendi kimliği, muhasebe bağı, yeni çekin kimlikleri — yükün yapısından, değerin biçiminden değil); geçici kimlik sırayla \"#n\" olur, bağ yapısı izde kalır."] },
  { surum: "1.744.274", tarih: "07.12.2026", eklenen: [], degisen: ["Yanıt kaybında \"bulunamadı\" artık \"ulaşmadı\" sayılmıyor: aynı işlem kimliğiyle sunucuda kayıt görünmüyorsa ilk istek hâlâ işleniyor olabilir — uygulama aynı kimlikle yeniden gönderir (sunucu istek kilidinde ilk işlemi bekler, kayıt varsa `zatenVar`), yanıt yine gelmezse \"Sonuç doğrulanamadı\" der; ertelenmiş doğrulama bulamazsa \"henüz bulunamadı, izleniyor\" der (kesin hüküm yok)."], duzeltilen: ["Sonucu belirsiz işlemin yeniden denemesi yeni kimlikle gidiyordu: arada başka cihaz güncellemesi ilk işlemin sonucunu (sipariş kaleminin karşılananı) getirince yükün `alt` satırları değişiyor, parmak izi tutmuyor, sunucu ikinci fişi yazıyordu (işleniyor + yanıt kaybı sınaması, sevk). Parmak izi artık bağlı kayıtların son hâline değil işlemin kendisine (fiş / stok / cari / kasa satırları, kalem artışı) bakıyor.", "G1: açık tamir işi varken üretim emri \"Tamamlandı\" ve üretim kapandı işaretli yazılıyordu (079 `tumuTamam` tamir ataması eklenmeden önce hesaplanıyordu). Durum artık tamir atamalarından sonraki ilerlemeden; tamir işi geri alınınca adım / emir yeniden hesaplanıyor (100 `uretimProsesVerGeriAl`). Stok ve işçilik değişmedi."] },
  { surum: "1.744.265", tarih: "07.12.2026", eklenen: ["Sonucu belirsiz fiş için sonradan doğrulama: yanıtı gelmeyen ve o an sunucudan da okunamayan işlem, bağlantı gelince ve dakikada bir aynı işlem kimliğiyle sorulur; kayıtlıysa fiş numarasıyla, ulaşmadıysa \"yeniden girebilirsiniz\" diye bildirilir (078 `belirsizFisleriDenetle`, 100)."], degisen: [], duzeltilen: ["B1 — yanıt kaybında yanlış \"hiçbir değişiklik yapılmadı\": ağ hatası ya da ağ geçidi yanıtında (030 `agHatasi` / `agGecidi`) fiş sunucuda işlenmiş olabilir; kullanıcı iletiye güvenip yeniden girince ikinci tahsilat oluşuyordu (claude-dort-tahsilat-kesinti B, 186'da da). Artık fiş istek kimliğiyle okunur: VAR → aynı yük aynı kimlikle yeniden gönderilir (`fis_kes` / `fis_kes_rez` zatenVar — yazmaz), normal başarı; YOK (iki okuma) → \"sunucuya ulaşmadı (doğrulandı)\"; okunamadı → \"Sonuç doğrulanamadı; yeniden kayıt girmeyin\". Sunucu reddinde eski metin kalır (işlem geri alındı). Yollar: tahsilat / para fişi (100 `paraFisiKes`), stok fişi (100 `stokFisiKes`), cari fişi (089), üretim teslimi (079), sipariş teslimi (081), İşi Ver (080 — sunucuda kalan son fiş geri alınır)."] },
  { surum: "1.744.256", tarih: "06.12.2026", eklenen: [], degisen: [], duzeltilen: ["Yayın öncesi madde 1 — 178 kurulurken geri alma: uygulama açıkken 178 kurulunca PostgREST'in şema önbelleği `fis_iptal_rez`i birkaç saniye tanımıyor (404); geri alma eski yola (`fis_iptal_toplu` + REST iade) düşüyor, veritabanındaki `rez_tuketilen_koru` iadeyi yok sayıyordu → fiş iptal, rezervasyon tüketimi geri alınmamış (sessiz; zincir G5). Artık iade varsa ve 178 veritabanında kuruluysa (`stk_ayar.rez_tuketim_kurulum`) geri alma hiç yapılmıyor (\"birkaç saniye sonra yeniden deneyin\"); okunamazsa da duruluyor. Eski yoldan giden iade yazıldıktan sonra sunucudan okunuyor: işlenmemişse satır inceleme şeridine (REZ178) ve günlüğe.", "Yayın öncesi madde 2 — 42883 ayrımı: `sunucuIslevYokMu` her 42883'ü \"işlev yok\" sayıyordu; işlevin İÇİNDEKİ yardımcı ya da işleç eksik olsa da (gerçek PG: \"function public.rez_satirlari(text[]) does not exist\") eski yola düşülüyordu. Artık 42883 yalnız iletideki işlev adı çağrılan işlevin kendisiyse \"yok\" (`fis_kes_rez`, `fis_iptal_rez`, `rez_tuketim_tamamla`); değilse hata gerçek (\"Geri alınamadı — hiçbir değişiklik yapılmadı\").", "Yayın öncesi madde 3 — sunucu (178 `rez_tuketim_tamamla`): çok fişli iş vermenin geç tamamlamasında önceki fişte BAŞKA bir rezervasyonun izi varken bütün çağrı \"zatenUygulandi\" dönüyor, kalan rezervasyonlar uygulanmıyordu. Artık satır başına: yalnız kendi rezervasyonunun izi olan satır atlanır, öteki satırlar o fişlerin dolu kapasitesi düşülerek uygulanır (aynı satır iki rezervasyona sayılmaz). 178 dosyası değişti (sha 182 / 185'te). 247 terk (hiç yayınlanmadı)."] },
  { surum: "1.744.247", tarih: "06.12.2026", eklenen: [], degisen: [], duzeltilen: ["178 oturum içinde kurulunca / geri alınınca rezervasyon tüketimi kayboluyordu (B-178): sunucu yolu yokluğu oturum boyunca önbellekte tutuluyordu (178 kurulduktan sonra da `fis_kes` + ayrı REST yazması sürüyor, 178'in `rez_tuketilen_koru` tetikleyicisi REST'le gelen tuketileni sessizce eski bırakıyordu) ve onarım kaydı yazma kuyruğa girer girmez siliniyordu. Artık her teslim / iş verme `fis_kes_rez`i ve geri alma `fis_iptal_rez`i yeniden dener; sade `fis_kes`ten sonra rezervasyon farkı önce `rez_tuketim_tamamla` ile (sunucu: güncel değeri zaten hedefe eşit satırı atlar — çift tüketim yok; iş vermenin ara fişleri `rezFisler`), işlev yoksa REST yazmasıyla gider; onarım kaydı teslimden ÖNCE yazılır, yalnız sunucu onayında ya da yazma indikten sonra sunucudaki `tuketilen` gerçekten değiştiyse silinir (`rezYazmasiEtkiliMi`: 178 yeni kurulmuşken API birkaç saniye işlevi görmez, REST yazması iner ama koruma yok sayar — kayıt kalır, onarım döngüsü yeniden dener). 178 geri alınırken açık oturumun aldığı \"işlev yok\" (42883) de işlevsiz yol sayılır (eskiden teslim \"kaydedilemedi\" diyordu). 178 sürüm eşiği 1.744.247.", "Sürüm kapısına takılan (AT001 \"uygulama eski\") bekleyen kayıt, cihaz güncellendikten sonra da yalnız \"Yeniden dene\"yi bekliyordu (eski cihazın teslim tüketimi ve üretim kartı güncellenene dek ihtiyaç yanlış görünüyordu): reddeden sürüm bugünkünden eskiyse artık dakikalık denemede kendiliğinden gönderiliyor. 178 bu arada kurulduysa rezervasyon tüketimi REST'le işlenemez (sunucu tüketimi yalnız fişle kabul eder): yazma indikten sonra sunucudaki değer okunur, işlenmemişse satır inceleme şeridine alınır (yerel hâl saklı, günlüğe yazılır) — sessiz kayıp ve çift yazma yok.", "Fiş sade yoldan kesildikten sonra rezervasyon farkının sunucuya gönderimi ağ hatası alınca ya da sunucu tüketimi onaylamayan bir yanıt verince yerel rezervasyon güncellenmiyordu (ekranda ihtiyaç bayat kalıyordu; 178 yokken sonraki deneme de ayrı yazmayı göndermiyordu): artık bu durumda da yerel liste güncelleniyor ve ayrı yazma gidiyor, onarım kaydı yazma etkili olana dek kalıyor."] },
  { surum: "1.744.238", tarih: "06.12.2026", eklenen: [], degisen: ["Rezervasyon tüketimi fişle aynı sunucu işleminde (178 `fis_kes_rez` / `fis_iptal_rez`): teslim ve iş vermenin rezervasyon farkı fiş yüküyle gidiyor, sunucu bağı (emrin siparişi) ve miktarı (fişin çıkış / iade satırları) doğrulayıp aynı işlemde yazıyor; yanıtta güncel satırlar. Geri almada izi olan fişin rezervasyonu sunucuda tam uygulanan kadar geri dönüyor. 178 yoksa 1.744.229 yolu (ayrı yazma + açılış defteri); 1.744.229 defterindeki girdi 178 varsa `rez_tuketim_tamamla` ile sunucuda tamamlanıyor."], duzeltilen: ["Zincir E1: teslim sunucuda işlendi, yanıt kayboldu, tarayıcı bir daha açılmadı → rezervasyonun tüketileni sunucuda eksik kalıyordu (başka cihaz serbest stoğu eksik, ihtiyacı fazla görüyordu)."] },
  { surum: "1.744.229", tarih: "06.12.2026", eklenen: [], degisen: [], duzeltilen: ["Fiş matrisi aynı ürün + renk + bedende yalnız ilk kalemi gösteriyordu: planlamada bölünmüş sipariş kalemi \"Siparişten ekle\" ile iki kalem geliyor, ikincisi görünmeden kaydediliyordu (40'a 4 yazılınca fiş 4 + 2 çıkarıyor, × yalnız görüneni siliyordu). Hücre artık toplamı gösteriyor, girilen miktar sipariş kalemlerine sırayla (her biri en çok kendi kalanı) dağıtılıyor, × o bedenin bütün kalemlerini çıkarıyor; her parçanın sipariş bağı korunuyor", "Üretim teslimi sunucuda işlenip yanıt kaybolur ve tarayıcı kapanırsa hammadde rezervasyonunun tüketileni yazılmıyordu (hayalet ayrılmış stok, serbest stok eksik görünüyordu). Teslimden önce rezervasyon farkı bu cihazda bekleyen kayda yazılıyor; açılışta ve dakikada bir sunucuda fiş var mı bakılıyor, varsa fark uygulanıyor, fiş yoksa ya da iptalse atılıyor", "Peşin tahsilat / ödeme fişin biriminden farklı birimdeki kasaya giderken kullanılan kur kayda yazılmıyordu; kasa tutarı 2 haneye yuvarlandığı için kur sonradan iki tutardan geri hesaplanamıyordu (33,33 $ × 41,3721 → 1.378,93 ₺ → 41,37203). Kasa satırına cari kartı tahsilatıyla aynı biçimde kur, cari birimi ve cari tutarı; cari satırına kalem çevrimiyle aynı biçimde kur yazılıyor", "Sunucu (174 güncel hâli, KR145): siparişe bağlı ve planlanmış kalemi olan emrin sipariş bağı eski bir cihazdan boşaltılamıyor (ihtiyaç ikinci kez sayılıp fazla planlanıyordu); sipariş iptali, fiş bağı çözme ve plan geri alma çalışmaya devam ediyor"] },
  { surum: "1.744.221", tarih: "06.12.2026", eklenen: [], degisen: ["Bulut açıkken üretim planlama (Tedarik Planlama / toplu üretim) sunucuda TEK işlem: emir, kalem bağı / kısmi bölme ve hammadde rezervasyonu birlikte yazılıyor; üretim numarasını sunucu veriyor (en büyük kullanılmış + 1, çöp ve silinen arşivi dahil). Üretim silme (plan geri alma) fiş iptali, bağ temizliği, bölünmüş kalemin birleşmesi ve üretimin bütün rezervasyonlarıyla tek işlem", "Sunucu paketi 174 (uretim_planla / uretim_plan_geri_al) kurulu değilse planlama ve üretim silme hiçbir şey yazmadan nedeniyle duruyor; eski üç ayrı yazmaya dönülmüyor"], duzeltilen: ["Planlama üç ayrı istekle yazılıyordu (emir, rezervasyon, kalem): arada bağlantı koparsa ya da biri reddedilirse bağsız emir, emirsiz bağ ya da rezervasyonsuz emir kalıyordu", "İki cihaz aynı kalemi aynı anda planlayabiliyor, aynı üretim numarasını üretebiliyordu; başka cihazın planladığı ya da teslim aldığı kalemi bayat ekrandan planlamak artık reddediliyor (siparişi yenileyin)", "Hareketsiz (henüz iş verilmemiş) üretim silinince hammadde rezervasyonları silinmiyor, silinmiş emrin talebi Depo'da kalıyordu", "Bağımsız inceleme: aynı istek kimliği farklı içerikle, yinelenen / eksi miktarlı kalem, başka ürünün emrine bağ, geri almada kalemin başka siparişe ya da başka üretime taşınması ve aynı numaralı başka üretim sunucuda reddediliyor; yanıt sonrası yeni emir ve rezervasyonun sürümü biliniyor (sahte çakışma yok); sunucuda silinmiş üretimde hammadde adımı düşerse ileti 'SİLİNMEDİ' demiyor; 502/503/504 'sonuç bilinmiyor' sayılıyor", "Planlama ve plan geri alma kalemin yalnız miktarını ve planlama bağını yazıyor: başka cihazın değiştirdiği fiyat, para birimi, ad ve not bayat ekranın kopyasıyla ezilmiyor; kısmi planlamada bölünen yeni kalem sunucudaki güncel kalemden kopyalanıyor (1.744.195 derlemesinin yerine; 195 / 196 yayınlanmadı)", "İkinci bağımsız inceleme (6 Aralık): eski sürüm planlı kalemin miktarını, modelini, rengini ya da bedenini bağı aynı bırakarak değiştirip kalanı yeniden planlatabiliyordu (fazla üretim) — sunucu artık durduruyor (renk adı değişikliği hariç); plan geri almada miktar başka bedene / modele taşınamıyor; yeni emrin adım alanları, aşaması ve ek alanı tür ve değer olarak denetleniyor; miktarlar en çok 6 ondalık; boşluklu bağ numarası da görülüyor"] },
  { surum: "1.744.219", tarih: "06.12.2026", eklenen: [], degisen: ["Proses Planlama: kuyruk, kapasite ve bitiş tahmini kalan (henüz verilmemiş) işten; açık iş, tamir bekleyen ve kısmen hazır adet ayrı gösteriliyor; beden bazında kalan/hurda/tamir 056 ortak çekirdeğinden (hammadde ihtiyacıyla aynı formül)"], duzeltilen: ["Proses Planlama: adımda tek iş verilince adım kuyruktan tamamen düşüyor, kalan çiftler hiçbir yerde görünmüyor ve plan satırı kayboluyordu", "Bağımsız inceleme (6 Aralık): önceki bir adıma tamire dönen çift Proses Planlama kuyruğundan düşüyordu (İşi Ver yeniden verilecek iş gösterirken) — artık iki ekran aynı sayıyı gösteriyor; «kısmen hazır» tamire ayrılan çifti geçmiş sayıyordu; emirde aynı beden iki satırda geçince hammadde ihtiyacı ve kuyruk eksik çıkıyordu (40:5 + 40:3 → 6)", "İkinci bağımsız inceleme (6 Aralık): tamamlandı işaretli adımdan önceki adıma tamire dönen çift kuyrukta 0 görünüyordu — artık kuyrukta, «adımı yeniden açın» nedeniyle; çift önceki adımda hâlâ onarımdayken «kısmen hazır» sayılıyordu; tamir işinin teslimde yeniden tamire ayırdığı çift kuyruğa geri dönmüyordu"] },
  { surum: "1.744.217", tarih: "06.12.2026", eklenen: [], degisen: ["Planlama bütünlüğü (1.744.132–1.744.167) yayındaki 1.744.186 üzerine alındı: sipariş kartı, MRP ve rezervasyon deposu aynı kalan ihtiyaç hesabından; ayrıntı 1.744.150 kaydında"], duzeltilen: ["Depo okutma ekranında mamul tablosu belirsiz koliyi göstermiyordu (serbest düşük, fark okunmuyordu): Mamul Deposu ile aynı «Belirsiz koli» sütunu eklendi, yalnız belirsiz koli varken görünür", "Bağımsız inceleme (6 Aralık): alış rezervasyonu artık siparişlerin NET açığına dağıtılıyor (önce defterden karşılanmış siparişe gidip MRP aynı miktarı ikinci kez öneriyordu); defter tarihleri iç içe geçince kart / MRP ile Rezervasyon deposu farklı ayrılan gösteriyordu, ikisi de satır satır aynı sırayla dağıtıyor; kendi hazır kolisine konmuş, üretimden stoğa girmiş mal serbest stoktan iki kez düşülüyordu; hammadde ürün kartı ve depo okutma ekranı da aynı ortak hesabı kullanıyor", "İkinci bağımsız inceleme (6 Aralık): aynı siparişte planlı kalemin hazır kolisi, planlanmamış ikinci kalemin serbest payından bir kez daha düşülüyordu (ikinci kalem «üretilecek 0», hammadde 0 görünüyordu); yalnız üretim planlı MRP'de her alıştan sonra yeniden yarım net öneriliyordu; kalem net payları yuvarlanınca toplam siparişin netinden sapıyordu; iki siparişin paylaştığı emrin stoğa girişi her siparişte yeniden sayılıp üçüncü siparişin serbest payını sıfırlıyordu"] },
  { surum: "1.744.186", tarih: "06.12.2026", eklenen: [], degisen: ["Gönderilemeyen değişiklik beklerken kayıt başka cihazda değiştiyse \"İnceleme gerekiyor\" şeridi aynı denemenin neden geçmeyeceğini (başkasının değişikliğinin üzerine yazılmaz) ve \"Yerel hâli bırak\"ın sonucunu (bu cihazdaki değişiklik uygulanmaz, yerel kopyası varsa günlüğe saklanır; aynı tablonun bekleyen öteki değişiklikleri de bırakılır; üretimde fişi kesilmiş iş kendiliğinden işlenir, sunucuya ulaşmamış iş yeniden verilir) açıkça yazıyor"], duzeltilen: ["Sürüm çakışmasında \"Yeniden dene\" basılınca hiçbir şey gönderilmeden şerit kalkıyor ve bu cihazdaki değişiklik iz bırakmadan düşüyordu — bu satırda düğme artık yok", "İş verirken ara proses kendiliğinden tamamlandığında kart yazılamaz ve arada başka cihazda değişirse, kart sonradan düzeltilirken iş verilen adım \"verildi\" işaretlenmiyordu: Üretim ekranındaki proses özeti adımı \"henüz verilmemiş\" sayıyordu"] },
  { surum: "1.744.179", tarih: "05.12.2026", eklenen: [], degisen: ["Uygulama aynı tarayıcıda aynı anda tek sekmede (ya da tek pencerede) çalışıyor. İkinci sekme \"Uygulama başka bir sekmede açık\" ekranı gösteriyor ve öteki sekme kapanınca kendiliğinden açılıyor"], duzeltilen: ["İki sekme açıkken birinin başarılı kaydı ötekinin gönderilmeyi bekleyen kayıtlarını siliyordu: o sekme kayıt gönderilirken kapanırsa üretim kartı teslimden sonra \"Kesim / adım açık\" kalabiliyordu", "Teslimden ya da iş vermeden sonra üretim kartının durumu yazılırken tarayıcı kapanır ve kart arada başka cihazda değişirse kartın durumu (adım tamamlandı, bölüm işçilik tahakkuku) hiç yazılmıyordu. Artık açılışta ve dakikada bir sunucudaki güncel kart üzerine uygulanıyor; başka cihazın değişikliği korunuyor"] },
  { surum: "1.744.172", tarih: "05.12.2026", eklenen: [], degisen: ["Üretim teslimi yalnız fiş defterinden (sunucuda tek işlem: stok, atama, işçilik birlikte) kaydediliyor. Fiş defteri kullanılamıyorsa (ayar okunamadı, sunucu işlevi yok ya da çalıştırma yetkisi yok) teslim hiçbir şey değiştirmeden duruyor ve nedeni yazıyor"], duzeltilen: ["Kayıt buluta gönderilirken tarayıcı kapanırsa yarım kalan parçalar (örneğin stok hareketleri) açılışta aynı işlem kimliğiyle tamamlanıyor; çift kayıt oluşmuyor, başka cihazın değişikliğinin üzerine yazılmıyor", "Yanıtı kaybolan bir kayda sonradan yeni değişiklik eklenirse bu değişiklik \"zaten gönderildi\" sayılmıyor, ayrıca gönderiliyor", "Teslimde fiş kesilip üretim kartının durumu (adım tamamlandı, aşama) yazılamadığında \"teslim edildi\" denmiyor: bağlantı yoksa \"Cihazda bekliyor\", kart başka cihazda aynı anda değiştiyse durum güncel kart üzerine yeniden uygulanıyor, olmazsa \"teslim eksik\" yazıyor"] },
  { surum: "1.744.167", tarih: "05.12.2026", eklenen: [], degisen: ["Planlama bütünlüğü (1.744.150) ile barkodlu atölyenin yanıt kaybı / yenileme / sonuç bağlama düzeltmesi (1.744.165) tek sürümde birleşti; ayrıntı bu iki kayıtta"], duzeltilen: [] },
  { surum: "1.744.165", tarih: "05.12.2026", eklenen: [], degisen: ["Barkodlu atölyede cihazda bekleyen işlem sayfa yenilense de korunuyor: aynı kod yeniden okutulursa hiçbir şey yapılmıyor (istemeden teslim başlamıyor). Bekleyen işlemin sonucu yalnız o işlemin kayıtlarından okunuyor"], duzeltilen: ["Bağlantı koptuğunda bir yazmanın yanıtı kaybolursa uygulama bunu \"başka cihaz değiştirdi\" sanıyor, teslimin stok hareketlerini hiç göndermiyordu (atama ve işçilik sonradan gidiyor, stok eksik kalıyordu). Artık kendi yazmasını tanıyıp teslimi eksiksiz tamamlıyor", "Gerçek bir çakışmadan sonra bu cihazın eski verisi, bir sonraki kayıtta başka cihazın değişikliğinin üzerine yazılabiliyordu. Artık ekran güncellenene kadar aynı kayda yazma duruyor; çakışan teslim / iş verme bu cihazda geri alınıyor", "Fiş defteri sunucuda kurulu değilken, başka cihazın az önce teslim ettiği işi okutan cihaz teslim reddedilse de o işin fiş defteri kaydını kendi (hiç yazılmamış) hareketleriyle eziyordu. Artık teslimin fiş defteri kaydı yazma sonucu gelince gönderiliyor; çakışmada hiç gönderilmiyor", "İlgisiz bir inceleme kaydı, eksiksiz gönderilen teslimi \"KAYDEDİLMEDİ\" gösteriyordu; bir satırı reddedilen işlem ise \"kaydedildi\" görünebiliyordu. İkisi de düzeldi"] },
  { surum: "1.744.157", tarih: "05.12.2026", eklenen: [], degisen: ["Planlama bütünlüğü (1.744.150) ile barkodlu atölyenin cihazda bekleyen kayıt düzeltmesi (1.744.155) tek sürümde birleşti; ayrıntı bu iki kayıtta"], duzeltilen: [] },
  { surum: "1.744.155", tarih: "05.12.2026", eklenen: [], degisen: ["Barkodlu atölyede bağlantı yokken verilen iş / teslim \"Cihazda bekliyor — yeniden okutmayın\" olarak gösteriliyor; bağlantı gelip kayıt gönderilince ya da sunucu reddedince ekran ayrıca bildiriyor. Bekleyen iş yeniden okutulursa ikinci kez yazılmıyor"], duzeltilen: ["Fiş defteri kullanılmayan cihazda reçeteye bağlı tüketimli teslim ekranda \"teslim edildi\" görünüp sunucuya hiç gitmiyordu (sunucu bu tüketimi yalnız fiş defterinden kabul ediyor, gönderim de kendi üretim yazmasını bekleyip takılıyordu); artık hiçbir şey yazmadan nedeniyle duruyor", "Başka cihazın değişikliği okunurken bu cihazda bekleyen stok değişikliği sunucudaki eski hâlle eziliyor, ardından bekleyen kayıt defteri \"hepsi gönderildi\" diye boşalıyordu: atama ve cari yazılıyor, stok hareketi kayboluyordu. Okuma sürerken yerelde değişen ya da bekleyen alan artık ezilmiyor, sonraki yoklamada yeniden okunuyor"] },
  { surum: "1.744.150", tarih: "05.12.2026", eklenen: ["Sipariş kartında mamul stok dökümü: her varyant için toplam · siparişe ayrılmış · belirsiz koli · serbest (kullanılabilir) ayrı satırda; Mamul Deposu'nda belirsiz koli ayrı \"Belirsiz koli\" satırı ve başlık toplamı", "Planlama Hammadde İhtiyaç'ta hesabı kesin olmayan renk satırının düğmesi \"Satın Al (elle) · ~N varsayım\" yazıyor (satın alma önerisi değil)", "Planlama satın alma penceresinde hesabı kesin olmayan satırın eksik miktarı \"~N varsayım\" olarak soluk gösteriliyor (satın alma önerisi değil); bu satıra elle miktar yazılırsa \"Rezervasyonsuz alım — siparişin ihtiyacını kapatmaz\" uyarısı çıkıyor ve alış ancak onay kutusu işaretlenince oluşuyor; mal gelince yalnız serbest stoğa giriyor, sipariş ihtiyacı açık kalıyor", "Sipariş kartı, Planlama (MRP) ve Rezervasyon deposunda hesabın kapsamı yazıyor; üretim emri, beden dağılımı, reçete, teslim kaydı ya da alış siparişi bağı eksikse \"Hesap kesin değil\" uyarısı nedeniyle gösteriliyor (sıfır verilmiyor): her satırda eksik bağ ve hesapta kullanılan varsayım ayrı yazıyor", "Planlanmamış kalemde serbest ürün stoğu \"serbest stoktan karşılanabilir\" olarak gösteriliyor — hesaplanan karşılama, stok ayırma değil; aynı stok siparişler arasında tarih sırasıyla bir kez paylaştırılıyor. Siparişin kendi hazır kolisindeki çiftler \"koliye ayrıldı\" olarak ayrı yazıyor", "Hesabı kesin olmayan satırlar toplu satın alma seçimine girmiyor; satın alma penceresi ve Depo düğmeleri bu satırların miktarını kendiliğinden yazmıyor, elle girilen miktar rezervasyonsuz alınıyor"], degisen: ["Belirsiz koli (durumu ya da sipariş bağı çözülemeyen hazır koli) yalnız kullanılabilir stok hesabından dışlanıyor: kimseye ayrılmıyor; fiziksel stok miktarı ve stok hareketleri değişmiyor (önceki metin \"stoktan düşülüyor\" diyordu)", "Rezervasyonsuz alım uyarısı iki anı ayırıyor: sipariş verilince alış hiçbir siparişe tahsis edilmez ve \"yolda\" sayılmaz, ihtiyaç açık kalır; mal teslim alınınca serbest stoğa girer ve ihtiyacı serbest stoktan karşılayabilir (ayırma değildir)", "Üç ekran aynı kalan ihtiyaç hesabını kullanıyor: tamamlanan proses ve bedenler, verilmiş açık iş, elle verilen miktar, fire ve tamir ayrı değerlendiriliyor; gerçekleşen tüketim ayrı gösteriliyor ve ihtiyaçtan çıkarılmıyor (fazla tüketim kalan üretimin ihtiyacını kapatmıyor)", "Rezervasyon talebi sahibinin kalan ihtiyacıyla sınırlı; ihtiyaçtan fazla ayrılan miktar ayrıca yazıyor", "Siparişi iptal edilmiş ya da siparişsiz açık üretim emirleri Planlama'da ayrı satır olarak, nedeniyle görünüyor; alış rezervasyonu bunlara yazılmıyor"], duzeltilen: ["Planlama renk satırındaki \"Satın Al · N\" düğmesi, eksiğin bir kısmı varsayımla hesaplandığında da kesin öneri gibi görünüyordu", "Siparişi iptal edilmiş koli yalnız sipariş iptaline bakılarak serbest sayılmıyor: koli Hazır olmalı, sevk izi bulunmamalı, başka aktif siparişe (doğrudan, üretim emri, rezervasyon ya da cari + içerik) bağlanmamalı ve işaretli sipariş gerçekten iptal olmalı; biri tutmazsa koli kimseye ayrılmıyor ve kullanılabilir stoktan dışlanıyor (Planlama ve Mamul Deposu aynı kural)", "Teslimi süren siparişte kart, tamamlanan işin hammaddesini yeniden eksik gösteriyordu; MRP ile kart aynı siparişte farklı sayı veriyordu", "Eksi stok, eksik ihtiyacı büyütüyor ve rezervasyonda dağıtılıyordu: artık kullanılabilir stok 0 sayılıyor, eksi değer ayrıca uyarı olarak görünüyor", "Alış rezervasyon dağıtımı ve alış özetinde miktarlar 2 haneye yuvarlanıyordu (0,125 → 0,13); kayıt hassasiyetinde (6 hane) hesaplanıyor"] },
  { surum: "1.744.148", tarih: "05.12.2026", eklenen: [], degisen: [], duzeltilen: ["Barkodlu atölyede iş alırken ekran sonucu beklemeden \"… çift alındı\" yazıyordu: bağlantı düşüp iş verilmediğinde ya da kayıt reddedildiğinde de başarı görünüyordu. Artık yalnız iş kaydedilince \"alındı\" yazıyor; kaydedilmezse nedeni yazıyor. İş ekranda verilip buluta yazılamadıysa (bağlantı düzelince yeniden gönderilir) miktar kutusu yine temizleniyor; aynı miktarla bir okutma daha işi ikinci kez bölmüyor", "Aynı üretim kodu ya da parça barkodu hızlı iki kez okutulunca (ya da İşi Ver / Teslim Al iki kez basılınca) ikinci okutma işi ikinci kez gönderiyordu; ikinci teslim okutması da \"TESLİM KAYDEDİLMEDİ\" yazıyordu, oysa ilk teslim kaydediliyordu. Artık ikinci okutma ilkinin sonucunu bekliyor, hiçbir şey göndermiyor", "Sunucunun reçete tüketim kuralı okunamadığında ya da hesaptan sonra değiştiğinde üretim teslim ve İşi Ver eski hesapla devam etmiyor: hiçbir şey yazmadan duruyor, yeniden denemede güncel kuralla hesaplanıyor", "Üretim teslim alınırken reçeteden düşülen hammadde, beden beden satırlar 2 haneye yuvarlanıp toplandığı için fazla ya da eksik çıkıyordu (ör. Koli çift başı 0,125 × 8 çift → 1,01; çift başı 0,004 tek çiftlik bedende hiç düşülmüyordu). Artık tüketim, elle verilen, artan ve rezervasyon miktarları 6 hane hassasiyetinde; tek teslim, beden beden ve kısmi teslim aynı sonucu verir"] },
  { surum: "1.744.124", tarih: "04.12.2026", eklenen: ["Hammadde kartında pasif varyantlar (kart listesinde görünmeyen) adıyla gösteriliyor; renk / ölçü kullanımı seçilirken her birinin seçilen yapıya uyup uymadığı, uymuyorsa değişikliği engelleyip engellemediği ve nedeni (stok, geçerli hareket, açık rezervasyon, verilmiş iş) yazıyor"], degisen: ["Sunucu paketi 162 kuruluysa: stoğu 0, geçerli hareketi, açık rezervasyonu ve verilmiş iş bağı olmayan pasif varyant yapı değişikliğini engellemiyor; o varyantın ayrımı artık kullanılamayacağı için \"Anladım\" onayı isteniyor. Pasif varyant ve iptal edilmiş geçmişi silinmiyor; yeni yapıya aykırı pasif varyant yeniden açılamıyor, eski fişi geri alınamıyor"], duzeltilen: [] },
  { surum: "1.744.122", tarih: "04.12.2026", eklenen: [], degisen: [], duzeltilen: ["Başka cihazın değişikliğiyle (ya da renk / ölçü Belirle sonrası) stok tazelenince kartın KDV oranı ve harici barkodları ekrandan düşüyordu: KDV kutusu \"Varsayılan\", fişe varsayılan oran gidiyor, harici barkod okutması çözülmüyordu", "Tazelemeden sonra Barkodlar sekmesinde bir bedenin harici barkodu değiştirilince öteki bedenlerin harici barkodları sunucuda siliniyordu", "Başka cihazın bir karta yeni eklediği alan (ör. stok kodu, ilk kez girilen KDV oranı) tazelemede \"aynı\" sayılıp ekrana gelmiyordu; ürün kartında artık iki yönlü karşılaştırılıyor"] },
  { surum: "1.744.120", tarih: "04.12.2026", eklenen: [], degisen: [], duzeltilen: ["Stok kartında renk / ölçü kullanımı \"Belirle\" sonrası yanlış \"başka bilgisayar değiştirdi\" uyarısı çıkmıyor; kart sunucudaki hâliyle güncelleniyor (değişiklik ikinci kez yazılmıyor; gerçek başka cihaz çakışması uyarısı aynen duruyor)"] },
  { surum: "1.744.118", tarih: "04.12.2026", eklenen: [], degisen: [], duzeltilen: ["Sunucuda renk / ölçü paketi kurulu değilken kartta \"Belirle\" açık nedenle duruyor: kart değişmiyor, kaydedilmiş gibi görünmüyor", "Ürün kartı alanlarının yalnız sunucu paketi kuruluyken gönderilmesi ve sunucu ret iletisinin tam gösterilmesi 1.744.116 ile aynı (1.744.116 yayınlanmadı)"] },
  { surum: "1.744.116", tarih: "04.12.2026", eklenen: ["Yeni hammaddede renk kullanımı (Renkli / Renksiz) zorunlu seçiliyor; ölçü kullanımı \"beden/ölçü yok\" ve Ölçü Tipi seçiminden geliyor", "Stok kartında \"Renk / ölçü kullanımı\" satırı: eski kartta belirlenebiliyor, kullanılmamış kartta düzeltilebiliyor (kullanılmış kartı sunucu kilitliyor)"], degisen: ["Renk / ölçü kullanımı belirlenmiş hammaddede yalnız uygun renk / ölçü eklenebiliyor; renksiz hammaddenin reçete renk seçicisinde başka renk sunulmuyor; \"Renksiz varyanta renk ata\" yalnız belirlenmemiş kartta"], duzeltilen: [] },
  { surum: "1.744.114", tarih: "03.12.2026", eklenen: [], degisen: ["Çöp kutusunda \"İçerik\" ham veri yerine okunur özet gösteriyor: müşteri / ürün adları, tarihler, tutarlar, durum; sipariş ve teklif kalemleri, ürün varyantları, üretim beden dağılımı ve proses adımları tablo olarak. Ham kayıt \"Teknik ayrıntı (ham kayıt)\" düğmesiyle açılıyor; şifre benzeri alanların değeri orada da gizli. Müşteri / ürün silinmişse kayıtta saklı adı gösteriliyor. Teklif türü filtrede adıyla görünüyor"], duzeltilen: [] },
  { surum: "1.744.112", tarih: "03.12.2026", eklenen: [], degisen: [], duzeltilen: ["İş verilirken verilen hammadde teslimde, aynı hammadde / renk / boy için bu teslimde adedi olan reçete satırına tek satır olarak bağlanıyor (önceden kartın ilk satırına bağlanıyor, o beden emirde yoksa teslim KR089 ile reddediliyordu). Uygun satır yoksa teslim açıklayıcı iletiyle duruyor. Tek satır beden bazında dağılım göstermez"] },
  { surum: "1.744.110", tarih: "02.12.2026", eklenen: [], degisen: ["İş verirken kutu (değişken ambalaj), emirde kutu seçilmemişse verilen hammadde listesinde yer almıyor; kutu, kutunun düştüğü adımda üretim kartından seçiliyor"], duzeltilen: ["Atölye ve barkodlu atölye ekranından teslimde kutu seçilmemişse teslim yapılmıyor (önceden reçetedeki varsayılan kutu düşüyordu); teslim fişi basılmıyor, ileti veriliyor", "Barkodlu atölye ekranı sunucu teslimi reddettiğinde (herhangi bir nedenle) artık \"teslim edildi\" yazmıyor; \"teslim kaydedilmedi\" ve nedeni yazılıyor, iş elde açık kalıyor. Atölye ekranı da teslim fişini yalnız kayıt başarılıysa basıyor"] },
  { surum: "1.744.106", tarih: "02.12.2026", eklenen: ["Siparişte ve üretim kartında (kutunun düştüğü adımda) kutu rengi ya da \"Kutusuz\" seçimi (\"Kutusuz\" sunucu Paket R 16 ile)"], degisen: ["Reçete onayı kart başına: aynı adımda aynı hammaddenin her kartı ayrı; \"N. Renk\" kartı yalnız N bileşenli renkte; kutu kartı da aranır", "Kutu seçilmemişse reçetedeki varsayılan kutu düşmez; kutu adımında seçilmeden teslim alınmaz"], duzeltilen: [] },
  { surum: "1.744.102", tarih: "02.12.2026", eklenen: ["Reçete hücresinde \"Bu renkte kullanılmaz\" seçilebiliyor: hammadde o renkte bilinçli olarak kullanılmıyorsa hücre eşleşmiş sayılır, tüketim olmaz; eşleştirilmemiş hücre ise sunucuda (Paket R sürüm 16) teslimi durdurur"], degisen: ["\"Bu renkte kullanılmaz\" kararı yeni renge, şablona kendiliğinden geçmez; stok değişiminde korunur"], duzeltilen: ["Renk ekleme bildiriminde aynı hammadde iki adımda boşsa adı bir kez yazılır"] },
  { surum: "1.744.100", tarih: "02.12.2026", eklenen: [], degisen: [], duzeltilen: ["Ürüne yeni renk eklenince ya da reçeteye hammadde eklenince, gerçek rengi olan hammadde bilinmeyen renk için kendiliğinden \"Renksiz\"e bağlanmıyor; hücre \"eşleştir…\" ile boş kalıyor ve uyarı veriyor"] },
  { surum: "1.744.98", tarih: "02.12.2026", eklenen: [], degisen: ["Reçete renk seçicisinde renksiz hammadde rengi \"Renksiz\", Tanımlar'daki gerçek \"Standart\" renk kaydına bağlı olan \"Standart (kayıt)\" yazıyor (değer ve tüketim aynı; tüketim sunucuda iki durumda da renksiz varyanta)"], duzeltilen: ["Yeni mamul rengi eklenince (ve model rengi kaynak renkten kopyalanınca) yeni satır örnek satırın renk / mamul renk kimliğini taşıyordu: adı \"Standart\" olan satır eski rengin (ör. Bej) kaydına bağlı kalıyordu. Adı değişen alanın kimliği artık taşınmıyor; kayıtta adın tek kaydı (aynı tıklamada açılan model renginde o kaydın kimliği) yazılıyor, adı \"Standart\" olup BAŞKA bir renk kaydına bağlı (çelişkili) yeni / değişen satırın bağı siliniyor; gerçek \"Standart\" kaydına bağlı satırın bağı yalnız adı yüzünden silinmiyor. Değişmeyen eski satırlara dokunulmuyor (1.744.96 ve 1.744.97 bu düzeltmenin dalda kalan ara derlemeleriydi)"] },
  { surum: "1.744.94", tarih: "01.12.2026", eklenen: [], degisen: ["Üretim açılışı (elle, sipariş planlaması, hurda telafisi): ürünün reçetesinde hammaddeli satır varken seçilen renge bağlı hiçbir satır yoksa üretim açılmaz; uyarı seçilen rengi, reçetedeki mamul renklerini ve aynı adlı başka renk kaydına bağlı satırları gösterir. Reçetesiz ürünün akışı değişmedi.", "Üretim adımları reçeteden tüketimle aynı kimlik esaslı renk eşleşmesiyle kurulur (eskiden adla): renk adı değişen ya da aynı adlı iki renk kaydı olan üründe adımlar tüketimle tutarlı."], duzeltilen: [] },
  { surum: "1.744.92", tarih: "01.12.2026", eklenen: [], degisen: [], duzeltilen: ["Üretim kartında tamamlanan prosesin detayındaki hammadde tablosu, sunucu fişiyle (ÜRT-…) kesilen teslimlerde Çıkan'ı 0 ve \"eksik\" gösteriyordu; hareketler artık üretim kimliği ve prosesin fiş ailesiyle bulunuyor. Geri alınan (iptal) teslimler sayılmıyor, artan iadesi çıkıştan düşülüyor, mamul girişi tabloya girmiyor. Güncel reçetede proses için satır olduğu hâlde hiçbiri üretimin rengine / bedenine uymuyorsa ayrı uyarı çıkıyor (reçetesiz proses iletisinden ayrı)."] },
  { surum: "1.744.90", tarih: "01.12.2026", eklenen: [], degisen: [], duzeltilen: ["Gün sonunda ürün bağı doğrulanamayan (ürün kimliği bulunamayan eski) fiş satırları artık aynı adlı başka satırlarla birleşmiyor: her biri kendi satır kimliğiyle, o da yoksa tek başına ayrı satırda ve \"(ürün bağı doğrulanamadı)\" işaretiyle görünüyor; hiçbir karta tahminle bağlanmıyor (ekran, e-posta, Excel)."] },
  { surum: "1.744.89", tarih: "01.12.2026", eklenen: [], degisen: [], duzeltilen: ["Gün sonu raporu (ekran, e-posta ve Excel) fiş, üretim ve diğer stok hareketi satırlarını ürün ADIYLA değil KİMLİĞİYLE grupluyor: aynı adlı iki ayrı kart artık tek satırda toplanmıyor; kart yeniden adlandırılınca satırlar ve toplamlar değişmiyor, görünen ad güncel ad. Üretim proses atamalarında model adı da kartın güncel adı."] },
  { surum: "1.744.87", tarih: "01.12.2026", eklenen: [], degisen: ["Ad düzeni artık kaydın kaynağına bakıyor: kullanıcının oluşturduğu kayıt (ürün, cari, Tanımlar listeleri, model, makine / kalıp, gider kartı ve grubu, rapor, hesap, sezon, site grubu) oluşturulurken adı düzenlenir ve \"kullanıcı kaydı\" işaretini taşır; uygulamanın kendiliğinden açtığı kartlar \"sistem kaydı\"dır, adı değişmez. Sayfa yenilense, kayıt başka yoldan (hızlı ekleme, özel kod alanı, site grupları) gitse de kural aynı. Önceki sürümdeki yazılan metni hatırlama yöntemi kaldırıldı."], duzeltilen: ["Telefonda bildirim artık alt menünün ÜSTÜNDE çıkıyor: bildirim görünürken de alt çubuktan ve \"Tümü\" listesinden ekran seçilebiliyor (önceden 4–12 sn örtüyordu). Bildirim yine dokununca kapanır; tablet ve masaüstünde yeri değişmedi."] },
  { surum: "1.744.85", tarih: "30.11.2026", eklenen: [], degisen: ["Yeni kayıt adlarının \"her kelime büyük\" düzeni (1.744.81) artık YALNIZ kullanıcının bir kutuya yazdığı ya da sorulduğunda girdiği adlara uygulanıyor. Uygulamanın kendiliğinden açtığı kartların adları (\"Kesim işçiliği\", \"Üretim hammadde gideri\", \"Satış gelirleri\" gibi) değişmiyor. \"ve\", \"ile\" gibi bağlaçlar da her kelime gibi büyük başlıyor (\"Ve\", \"İle\"); kısaltma ve kod istisnaları aynen."], duzeltilen: [] },
  { surum: "1.744.83", tarih: "30.11.2026", eklenen: [], degisen: [], duzeltilen: ["Stok kartının adı değişince fiş ve gün sonu satırları ürünü KİMLİĞİYLE buluyor ve kartın güncel adını gösteriyor; fiş kesildiğindeki ad ayrıca korunuyor (Fişler ekranında parantez içinde). Geçmiş kayıtlar değiştirilmedi. Fiş satırları, cari kartı ve sipariş kartında aynı adlı iki ayrı kart artık tek satırda birleşmiyor.", "Fişler ekranında satırın birim fiyatı, kuru ve tutarı ürün adıyla değil, stok satırıyla ortak hareket kimliğiyle bulunuyor: kart adı değişince fiyat \"—\" kalmıyor; aynı fişte aynı ürünün farklı fiyatlı iki satırı ayrı satırda kendi fiyatıyla görünüyor. Fiyat satırı kimlikle bulunamazsa tahmin edilmiyor, \"—\" açıklamasıyla kalıyor.", "Son alış fiyatları (ürün kartı, alış fişindeki son alış notu), hammadde maliyeti (son 3 ay alış ortalaması) ve gün sonu stok tutarı ürünü KİMLİĞİYLE buluyor: kart adı değişince alışlar karttan kopmuyor, aynı adlı iki ayrı kart birbirinin fiyatını almıyor. Ürün kimliği bilinmeyen eski alış kaydı hiçbir karta tahminle bağlanmıyor; ürün kartında \"kimliksiz, bağlanmadı\" diye ayrıca listeleniyor."] },
  { surum: "1.744.81", tarih: "30.11.2026", eklenen: ["Yeni kayıtların adları otomatik düzenleniyor: her kelimenin ilk harfi büyük, kalanı küçük (DİAMOND → Diamond, DENEME HAMMADDE → Deneme Hammadde; Türkçe İ/i, I/ı kurallarıyla). Ad kutusu terk edilince düzeltilmiş hâl görünür; kaydet'e doğrudan basılsa da uygulanır. Rakam içeren kelimeler (27001, MT268), e-posta / adresler ve kısaltmalar (LTD, ŞTİ, A.Ş., PVC, EVA, MM, KDV…; Tanımlar › Ürün › Özel'den eklenebilir) değişmez. Var olan kayıtların adları değişmez; ölçü (beden / boyut) adları düzenlenmez."], degisen: [], duzeltilen: [] },
  { surum: "1.744.80", tarih: "30.11.2026", eklenen: [], degisen: [], duzeltilen: ["Ürün kartı (ya da sipariş, üretim gibi bir kayıt penceresi) açıkken menüden, mobil alt çubuktan, \"Tümü\" listesinden ya da sekme şeridinden bir ekran seçilince o ekran öne geliyor; açık kart kapanmadan şeritte bekliyor (içindeki değişiklikler korunur). Önce yalnız sekme şeridi böyle çalışıyordu, menü seçimi kartın arkasında kalıyordu.", "Telefonda tam ekran pencereler (ürün kartı, sipariş, üretim, yazdırma, fatura…) alt çubuğun üstüne binmiyor; kart açıkken de menüye ulaşılıyor. (1.744.79 geri dönüş paketinin numarasıdır.)"] },
  { surum: "1.744.78", tarih: "30.11.2026", eklenen: [], degisen: [], duzeltilen: ["Renk kimliği dolu ama Tanımlar'da bulunamayan \"Standart\" adlı varyant renksiz sayılmıyor: barkodu basılmıyor (0000'a geçmiyor), okutulan kod ona çözülmüyor, renk atamasına girmiyor; kartta \"Renk kaydı bulunamadı\" uyarısıyla görünüyor. (1.744.77 geri dönüş paketinin numarasıdır.)"] },
  { surum: "1.744.76", tarih: "30.11.2026", eklenen: [], degisen: [], duzeltilen: ["Renksiz ayrımı renk kimliğiyle yapılıyor: Tanımlar'daki gerçek \"Standart\" renk kaydına bağlı varyant renksiz sayılmıyor — \"Renksiz\" yazılmıyor, ona renk atanamıyor, adıyla ve kaydın kodlarıyla görünüyor.", "Sunucudaki varyant kimlikleri okunamadığında, renksiz ile \"Standart\" kaydının birleşip birleşmediği doğrulanamayan satırlara barkod basılmıyor ve okutulan kod çözülmüyor (tahmin yok)."] },
  { surum: "1.744.75", tarih: "30.11.2026", eklenen: [], degisen: [], duzeltilen: ["Aynı ürün ve ölçüde renksiz varyant ile \"Standart\" adlı renk kaydına bağlı varyant birlikte varsa (ekranda tek satır görünürler) bu satıra barkod basılmaz ve okutulan kod satıra çözülmez; etiket iki varyanttan birine sessizce yönelmez. Eski barkod iki varyantta aynı olduğundan hangisi için basıldığı bilinemez."] },
  { surum: "1.744.74", tarih: "30.11.2026", eklenen: [], degisen: ["Renksiz varyantın barkodunda renk kodu ayrılmış 0000. Tanımlar'da \"Standart\" adlı bir renk kaydı varsa renksiz varyant artık onun kodunu almıyor; o kayda kimlikle bağlı bir varyant varsa onun barkodu değişmez. Eski etiketler (renksiz için basılmış, kaydın koduyla) okutulunca yine aynı renksiz varyanta çıkar; 0000 yalnız renksize çıkar."], duzeltilen: [] },
  { surum: "1.744.73", tarih: "30.11.2026", eklenen: ["Stok kartında \"Renksiz varyanta renk ata\": renksiz satır seçilen renge dönüşür. Renksizin stoğu, hareketi, reçete / sipariş / üretim bağı ya da tedarikçi barkodu varsa, ya da renk kartta zaten varsa atama yapılmaz ve nedeni yazılır (iki varyant birleştirilmez); onaydan önce eski ve yeni barkod gösterilir."], degisen: ["\"Renk Ekle\" her zaman yeni renk açar; renksiz varyantı artık ne yerine koyar ne sessizce kaldırır.", "Kartın renk başlığı gerçek renk sayısını, renksiz satırı ve varyant sayısını ayrı yazar (ör. \"1 renk + renksiz · 2 varyant\")."], duzeltilen: ["Renksiz satır \"Renksiz\" yazıyor; Tanımlar'daki \"Standart\" adlı renk kaydının kodları artık renksiz satırda görünmüyor.", "\"Standart\" (renksiz) adı açılışta, yeni varyantta ve reçete satırında Tanımlar'daki \"Standart\" kaydının kimliğine bağlanmıyor (reçetede ad değişince çıkan çelişki hatasının kaynağı)."] },
  { surum: "1.744.71", tarih: "30.11.2026", eklenen: [], degisen: ["Sunucudaki reçete tüketim denetimi en az sürüm 9 olmalı (kısmi teslimin kalan işi hammadde başına doğrulanıyor). (1.744.70 geri dönüş paketinin numarasıdır; bu sürüm 1.744.69'un yerine geçer.)"], duzeltilen: ["Kısmi teslimde kalan çiftlerin reçeteden hesaplanan hammaddesi hiç düşülmüyordu (ör. 20 + 12 teslimde yalnız 20 çiftin malzemesi). Artık her hammadde için ayrı karar veriliyor: iş verilirken ELLE girilen miktar ilk teslimde bir kez ve tamamen düşülür, reçeteden hesaplanan hammadde her teslimde o teslimin adedi kadar düşülür; iki kısmi teslimin toplamı tam teslimle aynı.", "Kısmi teslim edilen tamir işinin kalan çiftlerinde seçilen tamir hammaddeleri de düşülüyor."] },
  { surum: "1.744.69", tarih: "29.11.2026", eklenen: [], degisen: ["Üretim teslimi ve ara proses fişine \"reçeteye göre tüketildi\" işareti eklendi; sunucudaki reçete tüketim denetimi en az sürüm 8 olmalı. Sunucu artık tüketimi BU TESLİMİN beden dağılımıyla karşılaştırır: yalnız 41 teslim edilirken 40'ın reçete satırıyla tüketim, yanlış adetle tüketim ve teslim formu açıkken reçetede bedeni / \"Tüm Bedenler\" kapsamı değişen satırın eski hesabı reddedilir; hiçbir kayıt ve miktar değişmez, sayfa yenilenip yeniden denenir. (1.744.68 numarası geri dönüş sürümüne ayrıldı.)"], duzeltilen: [] },
  { surum: "1.744.67", tarih: "29.11.2026", eklenen: [], degisen: [], duzeltilen: ["(1.744.66 bu düzeltmenin ilk derlemesiydi; yayınlanmadı.) Tanımlar sunucudan hiç okunamadan açılan cihazda bekleyen tanım kaydı, bağlantı gelince başka cihazın aynı öğede yaptığı ad / kod değişikliğini eski kopyayla sessizce geri alabiliyordu (iki tanım işinin sırasına bağlıydı; yük altında ortaya çıkıyordu). Geçici taban artık yazmaya da taşınıyor, tabansız yazma yapılmıyor; yalnız bu cihazda olan öğe çakışma sayılmıyor, başka cihazda silinmiş kayıt yeniden oluşmuyor; gerçek çakışmada otomatik işler de yazmıyor. Bekleyen tanım kaydının tabanı saklanamadıysa (çok büyük ya da depolama hatası) ortak kayıttaki farklar artık sessizce sunucudakiyle değiştirilmiyor: yazma duruyor, bu cihazın değeri korunuyor ve İnceleme şeridinde karar isteniyor. (1.744.65 numarası geri dönüş sürümüne ayrıldı.)"] },
  { surum: "1.744.64", tarih: "29.11.2026", eklenen: [], degisen: ["Sunucudaki reçete tüketim denetimi (Paket R, en az sürüm 7) reçeteye bağlı HER gönderimden önce yeniden soruluyor; olumlu yanıt artık oturum boyunca saklanmıyor — paket sonradan kaldırılırsa açık kalan sayfa da tüketimi göndermiyor. (1.744.63 numarası geri dönüş sürümüne ayrıldığı için atlandı.)"], duzeltilen: [] },
  { surum: "1.744.62", tarih: "29.11.2026", eklenen: [], degisen: ["Sunucudaki reçete tüketim denetimi az önce kaldırılmışsa (sunucu önbelleği bayatken dönen hata) da \"kurulu değil\" olarak tanınır ve doğru açıklama gösterilir; tüketim iki durumda da gönderilmez."], duzeltilen: [] },
  { surum: "1.744.61", tarih: "29.11.2026", eklenen: ["Reçeteye bağlı tüketimden önce sunucudaki reçete tüketim denetiminin (Paket R, sürüm 6) kurulu olduğu doğrulanır; kurulu değilse ya da eskiyse tüketim gönderilmez, açıklayıcı mesaj gösterilir.", "Reçete: yeni ya da bağlantısı değişen satır pasif bir renk / ölçü kaydına bağlanıyorsa reçete kaydedilmez (eski satırın yalnız miktarını düzenlemek engellenmez)."], degisen: [], duzeltilen: ["Sipariş: ürününde aynı adlı iki renk kaydı (ör. Kahve K1 / K2) varken seçilmiş kayıt, sipariş kaydedilirken ilk kayda dönüşebiliyordu — ürün ya da renk değiştirilmese bile. Seçilmiş geçerli kimlik artık korunuyor; seçim yokken belirsizlikte hiçbir kayıt seçilmiyor."] },
  { surum: "1.744.60", tarih: "29.11.2026", eklenen: ["Üretim teslimi, ara proses tüketimi, üretim kartındaki hammadde hesapları, planlama ve hammadde ihtiyacı: bir üretim emrine ya da sipariş kalemine hangi reçete satırlarının uygulanacağı mamul rengi ve bedeninin KİMLİĞİYLE belirlenir (ad yalnız gösterim). Üründe aynı adlı iki renk kaydı varsa satırlar karışmaz. Sunucu (Paket R kuruluysa) tüketimde satırın emrin rengine ve bedenine uygunluğunu ayrıca doğrular; yanlış mamul satırıyla tüketim reddedilir.", "Reçete: yeni ya da mamul tarafı değişen satıra mamul rengi ve bedeni kaydının kimliği yazılır. Aynı adda birden çok kayıt varsa hangisi olduğu sorulur."], degisen: ["\"Tüm Bedenler\" bir kapsam seçeneği olarak kalır: beden kimliği yazılmaz, her bedende geçerlidir.", "Kimlikler okunamadıysa (ya da üründe ad tek kayda çıkmıyorsa) satır seçimi bugünkü gibi ada göre yapılır; kararı sunucu verir."], duzeltilen: [] },
  { surum: "1.744.59", tarih: "29.11.2026", eklenen: ["Üretim emri renk / beden kimliği taşımıyorsa (kimlikler yazılmadan önce açılmış emir) reçeteye bağlı tüketim gönderilmez: açıklayıcı mesaj gösterilir, hiçbir şey yazılmaz. Emir silinmez, değiştirilmez; ada bakarak eşleştirme yapılmaz."], degisen: [], duzeltilen: [] },
  { surum: "1.744.58", tarih: "29.11.2026", eklenen: ["Üretim tüketimi, üretim emri sunucuya kaydedilmeden gönderilmez: yoldaki emir yazması beklenir, emir sunucuda yoksa teslim gönderilmez ve açıklama gösterilir (hiçbir şey yazılmaz).", "Tüketim satırı reçetenin ekranda görülen birim miktarını ve prosesini de bildirir; reçete bu arada başka cihazda değiştiyse sunucu (Paket R) eski miktarla tüketimi reddeder — sayfa yenilenip güncel reçeteyle teslim alınır."], degisen: ["Reçete satırı düzenlenince (miktar, renk, açıklama, pozisyon…) satır kimliği KORUNUR; yalnız gerçek kopya ve yeni eklenen satır yeni kimlik alır. Miktar değişikliği artık sunucuda \"yeni satır\" sayılmaz, açık teslim formunun reçete bağı kopmaz."], duzeltilen: [] },
  { surum: "1.744.57", tarih: "29.11.2026", eklenen: ["Reçete: yeni ya da değişen satıra hammaddenin renk ve ölçü KAYDININ kimliği yazılır (ad yalnız gösterim). Hammaddede aynı adda birden çok renk / ölçü kaydı varsa reçete kaydedilirken hangisi olduğu sorulur (kayıt seçme penceresi, tür ve kodla); seçilmezse reçete kaydedilmez.", "Üretim tüketimi (proses teslimi ve ara proses) düşen her hareketle birlikte hangi ürünün reçetesindeki hangi satırdan geldiğini gönderir; sunucu (Paket R kuruluysa) düşülecek varyantı o reçete satırından çözer. Reçete bu arada başka cihazda değiştiyse ya da satır silindiyse teslim bütünüyle reddedilir, hiçbir şey yazılmaz."], degisen: ["Değişmeyen reçete satırlarına dokunulmaz (mevcut veri doldurulmaz); rengi / ölçüsü \"Standart\" olan satırın kimlik alanı olduğu gibi kalır.", "Siparişte seçilen ambalaj rengiyle düşen tüketim, rengin siparişten geldiğini bildirir (sunucu o satırda rengi reçeteyle karşılaştırmaz)."], duzeltilen: [] },
  { surum: "1.744.56", tarih: "29.11.2026", eklenen: ["Cari alış / satış fişi kalem girişi: seçilen renk + ölçü aynı adla birden çok varyanta denk geliyorsa (eski veri: aynı ad hem Beden hem Boyut kaydında) kalem eklenmeden önce hangi kayıt olduğu sorulur; seçilen varyantın kimliği fişe taşınır, vazgeçilirse kalem eklenmez. (Form yalnız ürünün mevcut varyantlarını sunar; tek varyantta satır zaten varyant kimliğiyle gidiyor.)"], degisen: ["Stok yazması, yoldaki Tanımlar yazmasını bekler: mamule yeni renk eklenince açılan model rengi önce sunucuya yazılır, varyant isteği sonra gider (yerel ölçümde varyant isteği henüz kayıtlı olmayan renk kimliğiyle gidip reddediliyordu)."], duzeltilen: ["Sunucunun reddettiği renk / ölçü satırının izi, aynı tablonun sonraki başarılı yazmasında kayboluyordu (bekleyenlerdeki \"inceleme gerekiyor\" kaydı siliniyor, sayfa yenilenince satır da işaret de gidiyordu). Artık her ret satır düzeyinde kalıcı inceleme kaydı: başka yazmalar silmez, sayfa yenilense de \"İnceleme gerekiyor\" şeridinde durur; \"Kaydı kapat\" ile ya da renk yeniden eklenince kalkar."] },
  { surum: "1.744.55", tarih: "29.11.2026", eklenen: ["Yeni ürün formu kimlik esaslı: seçilen her renk ve ölçü tek bir kayda bağlanır; aynı adda birden çok kayıt varsa hangisi olduğu sorulur (kayıt seçme penceresi, tür ve kodla). Seçilmezse, kimlikler okunamazsa ya da kayıt pasifse ürün kaydedilmez.", "Ürün kartında sunucunun reddettiği (ya da kimlik yüzünden gönderilmeyen) satır \"Sunucuya kaydedilmedi\" olarak işaretlenir; ekleme bildirimi sunucu sonucuna göre verilir (\"gönderiliyor\" → \"eklendi\" ya da \"SUNUCUYA KAYDEDİLMEDİ\")."], degisen: ["Bütün fiş yolları (stok girişi, üretim teslimi ve tüketim, sipariş teslimi, cari alış / satış fişi): hareket ürünün mevcut ve etkin tek varyantına denk geliyorsa satır varyant kimliğiyle gider. Yeni varyant açacak satırda seçilmiş / tek anlamlı renk ve ölçü kimliği taşınır; belirsiz, okunamayan ya da pasif kayıtta fiş hiç gönderilmez ve sebebi gösterilir. Pasif varyantta kimlik taşınmaz — pasif renge tüketimin reddi korunur.", "Mamul model rengi: bileşen renk seçilen kayıtla kurulur; aynı adda birden çok renk kaydı varken seçim yoksa model rengi açılmaz.", "Sipariş düzenlemede kalemin renk / ölçü kimliği kayıtta yeniden çözülür (ürün ya da renk değiştiyse eski kimlik taşınmaz)."], duzeltilen: ["Sunucunun kalıcı reddettiği varyant, aynı ürüne sonradan eklenen geçerli renkle birlikte yeniden gönderiliyor ve onu da düşürüyordu; reddedilen satır artık yeniden gönderilmiyor."] },
  { surum: "1.744.54", tarih: "29.11.2026", eklenen: ["Ürün kartı › Renk / Beden / Boyut ekle kimlik esaslı: listeden seçilen renk ya da ölçü KAYDININ kimliği varyanta kadar taşınır (köprü adı Tanımlar'dan yeniden aramaz). Aynı adda birden çok renk kaydı varsa seçenek kodla ayrışır; ölçü seçeneğinin değeri kayıt kimliğidir, Beden ve Boyut ayrı listelenir."], degisen: ["Varyant ada bakılarak açılmaz (stok v2 açıkken): aynı adda birden çok kayıt olup seçim yapılmadıysa, kimlikler sunucudan okunamadıysa ya da kayıt pasifse hiçbir şey eklenmez ve sebebi bildirilir. Köprü (stk_yaz) satır kimliğini önce kullanıcının seçiminden, sonra ürünün mevcut varyantından alır; Tanımlar'dan ad eşleşmesi son çaredir."], duzeltilen: [] },
  { surum: "1.744.53", tarih: "28.11.2026", eklenen: [], degisen: ["Kimlik yalnız ETKİN kayıtlarda kendiliğinden taşınır: pasif varyant ya da pasif renk / ölçü kaydında teslim ve fiş satırları bugünkü gibi adla gider (1.744.51–52 adayında, reçete rengi pasif renk kaydındaki varyanta denk gelince tüketim sessizce o varyanttan düşüyordu; sunucunun reddi korunmalıydı — yerel ölçümde yakalandı, yayınlanmadı). Stok girişi formunda pasif kayda giriş kutusu kapalı, çıkış açık. Görünüm sütunları (Paket S) artık kimlik kaynağı değil; tek kaynak sunucunun varyant tablosu."], duzeltilen: [] },
  { surum: "1.744.52", tarih: "28.11.2026", eklenen: ["Stok girişi (Bağımsız Stok Girişi / Çıkışı) kimlik esaslı: renk seçeneğinin değeri renk kimliği, her miktar kutusu bir varyant kimliği; ad yalnız gösterilir. Aynı adda birden çok renk kaydı varsa seçenek tür ve kodla, aynı adlı ölçüler grubuyla (Beden / Boyut) ayırt edilir. Kayıt varyant kimliğiyle gider; sunucu ürün, renk, ölçü ve etkinlik bağını doğrular."], degisen: ["Varyant kimlikleri artık sunucunun kendi varyant, renk ve ölçü tablolarından okunuyor (görünüm sütunlarına bağlı değil); okunamazsa ekranlar adlı seçimde kalır."], duzeltilen: [] },
  { surum: "1.744.51", tarih: "28.11.2026", eklenen: [], degisen: ["Kimlik dönüşümü (istemci, 1. adım): varyantların sunucudan gelen renk / ölçü kimliği okunuyor; fiş ve stok satırları (teslim, stok girişi / çıkışı, satış, alış) bu kimlikle gidiyor — sunucu kimlik varken adı aramıyor. Yeni sipariş kaleminde kimlik seçilen varyanttan alınıyor; rezervasyonda sunucudan gelen kimlik korunuyor. Kimlik vermeyen sunucuda (Paket S kurulu değilken) her şey eskisi gibi adla çalışır. İstemci addan kimlik uydurmaz.", "1.744.49 geri dönüş dosyasına, 1.744.50 yayınlanmamış fason paketine ayrıldığı için bu sürüm 1.744.51."], duzeltilen: [] },
  { surum: "1.744.48", tarih: "27.11.2026", eklenen: [], degisen: [], duzeltilen: ["Tanımlar › renk adı değiştirme: değişiklikten sonra ekrandaki Tanımlar eski adda kalıyordu (\"N üründe\" rozeti kayboluyordu). Daha önemlisi, aynı cihazdan sayfa yenilenmeden yapılan bir sonraki Tanımlar kaydı eski adı sunucuya geri yazabiliyor, sipariş kalemleri yeni adda kaldığı için bağ kopabiliyordu. Buluttan gelen Tanımlar artık ekrana işleniyor; başka cihazın Tanımlar değişikliği de açık ekrana yansıyor.", "Gönderilmeyi bekleyen bir Tanımlar değişikliği yeniden gönderilirken, başka cihaz bu arada AYNI öğeyi değiştirdiyse artık sessizce ezilmiyor: çakışma şeridi çıkıyor ve hangisinin geçerli olacağı soruluyor."] },
  { surum: "1.744.47", tarih: "27.11.2026", eklenen: [], degisen: ["Bu numara geri dönüş dosyasına ayrıldı (1.744.44 ile aynı uygulama). Yeni özellik içermez."], duzeltilen: [] },
  { surum: "1.744.46", tarih: "27.11.2026", eklenen: [], degisen: [], duzeltilen: ["Tanımlar › renk adı değiştirme artık sunucuda TEK işlem (stok-v2/guvenlik/26-b1-renk-ad-degistir.sql kurulu ise): Tanımlar, sipariş kalemleri, üretim, rezervasyon, koliler, reçete, renk resimleri ve harici barkodlar aynı anda güncellenir; değişiklik sırasında bu kayıtlara başka yazma araya giremez. Eskiden bu cihazın henüz görmediği, başka cihazdan az önce girilmiş sipariş kalemi eski adda kalıyor ve varyant bağı kopuyordu. Değişiklikten sonra eski bir sekmenin eski adla gönderdiği kayıt da sunucuda yeni ada çevrilir. Buluta gönderilmeyi bekleyen kayıt varken ad değiştirilmez. Sunucu kurulumu yoksa ad değiştirilmez ve bunu açıkça söyler (eski, hatalı yönteme dönülmez). Bir rengin eski adı başka bir renge verilemez (Yönetici serbest bırakmadıkça); eski adı belirsiz ya da rengi silinmiş kayıt sessizce bağlanmaz, açık uyarıyla reddedilir.", "Tanımlar iki cihazdan aynı anda kaydedilince birinin eklediği (ör. yeni renk) artık kaybolmuyor: kayıt sunucudaki sürümle koşullu yazılıyor, arada başka cihaz yazdıysa güncel hâl yeniden okunup birleştiriliyor. İki cihaz AYNI öğeyi farklı değiştirdiyse hiçbiri sessizce seçilmiyor: bu cihazın değişikliği bekletiliyor, üstteki \"İnceleme gerekiyor\" şeridinde hangi öğede ne çakıştığı yazıyor; \"Benimkini uygula\" ya da \"Sunucudakini al\" seçilir. (1.744.38 numarası renk adı düzeltmesinin ayrı dalında.)"] },
  { surum: "1.744.45", tarih: "27.11.2026", eklenen: [], degisen: ["Bu numara geri dönüş dosyasına ayrıldı (1.744.37 ile aynı uygulama; yalnız gerektiğinde yayına alınır). Yeni özellik içermez."], duzeltilen: [] },
  { surum: "1.744.44", tarih: "27.11.2026", eklenen: [], degisen: [], duzeltilen: ["Silme yetkisi olmayan kullanıcıda fiş iptali ve Geri Al düğmeleri artık görünmüyor (sunucu zaten reddediyordu)"] },
  { surum: "1.744.43", tarih: "27.11.2026", eklenen: [], degisen: ["Birleşik sürüm: 1.744.41 (üretimde \"İşi Ver\" ve \"Geri Al\" iletileri gerçek sonuca bağlı) ile 1.744.42 (fiyat alanları yetkiye bağlı) tek pakette; yeni davranış yok"], duzeltilen: [] },
  { surum: "1.744.42", tarih: "27.11.2026", eklenen: [], degisen: ["Fiyat alanları yetkiye bağlandı (sunucu kuralıyla birlikte): satış fiyatı ve satış fiyat kuralları \"Sipariş › düzenleme\", alış fiyatı ve alış fiyat kuralları \"Muhasebe › düzenleme\" yetkisi ister; yetkisi olmayan kullanıcıda fiyat kutuları kapalıdır. Yetkisiz bir fiyat değişikliği kayda girerse yalnız fiyat eski değerine döner, ürünün öteki alanları kaydedilir ve kullanıcıya söylenir", "Cari kartı: müşterinin fiyat grubunu değiştirmek \"Sipariş › düzenleme\" ve \"Cari › düzenleme\" yetkisi ister"], duzeltilen: [] },
  { surum: "1.744.41", tarih: "27.11.2026", eklenen: [], degisen: [], duzeltilen: ["Üretim › teslimi \"Geri Al\": teslim başka cihazda (ya da yanıtı kaybolan önceki denemede) zaten geri alınmışsa uygulama artık \"geri alındı\" demiyor ve kendi eski hesabını ekrana işlemiyor; \"zaten geri alınmıştı — bu işlem yeni bir değişiklik yapmadı\" der ve üretim, stok, cari ekranını sunucudaki güncel duruma getirir (iş arada yeniden teslim alınmışsa öyle görünür)", "Fişler › fiş iptali: fiş zaten iptal edilmişse ileti \"iptal edildi\" yerine \"zaten iptal edilmişti\" der", "Üretim › ara prosesin geri alınması: sonuç sunucudaki fişten doğrulanır; adım başka cihazda yeniden tamamlanmışsa \"geri alındı\" denmez", "Üretim › \"İşi Ver\": ileti artık kayıt buluta yazıldıktan sonra gösterilir; aynı iş aynı anda başka cihazdan verilmişse \"verildi\" yerine \"İş VERİLEMEDİ — bu üretim az önce başka bir cihazda değişti\" der"] },
  { surum: "1.744.37", tarih: "26.11.2026", eklenen: [], degisen: [], duzeltilen: ["Tanımlar › renk adı değiştirme: rengin geçtiği model kombinasyonları (ör. \"1054 - KAHVE SÜET/VİZON YILAN\" ve \"1055 - BEJ SÜET/VİZON YILAN\") ayrı kalıyor, yalnız yazımları değişiyor. Önceden rengin adı değişince (büyük/küçük harf dahil) modelin bütün kombinasyon renkleri rengin düz adına (\"Vizon Yılan\") dönüp tek renk gibi görünüyordu; reçetenin model rengi de aynı şekilde çöküyordu. Önceden çökmüş kayıtları bu sürüm geri getirmez (ayrı onarım)."] },
  { surum: "1.744.36", tarih: "23.11.2026", eklenen: ["Kasa & Banka › hesap › \"Hesaplar arası aktarım\": kasadan bankaya, bankadan kasaya, hesaptan hesaba para aktarımı yeniden arayüzde (cari virmanından ayrı işlem; kur çevirici ve aktarım sebebi aynen)."], degisen: ["Ödeme & Tahsilat'taki virman \"Cari virmanı (cariden cariye)\" adını aldı. Para birimi ilk carinin para birimidir; karşı cari başka para birimindeyse virman yapılmaz (kur dönüşümü yok). Aynı cari ve sıfır / eksi / boş tutar reddedilir."], duzeltilen: [] },
  { surum: "1.744.35", tarih: "23.11.2026", eklenen: ["Ödeme & Tahsilat › ödeme şekli \"Virman (cariden cariye)\": ilk cari ve karşı cari seçilir. Ödemede ilk cariye ödeme, karşı cariden tahsilat; tahsilatta ilk cariden tahsilat, karşı cariye ödeme. İki satır tek fişte (CVR-…), kasa / banka hareketi yok; geri alınca ikisi birden kalkar.", "Ödeme & Tahsilat › Kasa / Banka satırının yanında + düğmesi: yeni kasa ya da banka hesabı oradan açılır ve hemen seçilir."], degisen: ["Kasa & Banka ekranında Virman ve \"Yeni Kasa / Yeni Banka Hesabı\" düğmeleri kalktı (hesap düzenleme, arşivleme ve silme yerinde)."], duzeltilen: [] },
  { surum: "1.744.34", tarih: "20.11.2026", eklenen: [], degisen: [], duzeltilen: ["Ürün kartı › Reçete: \"Hammaddesiz proses ekle\" satırı yalnız reçetede hammadde satırı varken görünüyordu; reçetesi boş yeni üründe de görünür, ilk adım (ör. yalnız işçilikli Dikim) doğrudan eklenir."] },
  { surum: "1.744.33", tarih: "20.11.2026", eklenen: ["Sipariş başlığında \"Para Tipi\": cari seçilince carinin para birimi gelir; bu sipariş için değiştirilebilir (ör. USD müşteriye TL sipariş). Yeni kalemler bu para tipiyle eklenir; farklı para birimindeki kalem sayısı altında yazar. Düzenlemede kayıtlı para tipi korunur."], degisen: [], duzeltilen: [] },
  { surum: "1.744.32", tarih: "20.11.2026", eklenen: ["Finans › Kâr-Zarar: \"Son 3 ay\", \"Son 6 ay\" ve \"Tarih aralığı\" dönemleri. Atölye bölümü satırında dönemin çift başı gerçek maliyeti (dönem maaşı ÷ dönem adedi); bölüm dökümünde sezon bazında tablo (sezon siparişten; aynı ay iki sezon üretildiyse o ayın maaşı adede göre paylaştırılır; teslim girilmeyen ayın maaşı ayrıca gösterilir)."], degisen: [], duzeltilen: [] },
  { surum: "1.744.31", tarih: "20.11.2026", eklenen: [], degisen: [], duzeltilen: ["Onaylanan maaş fişleri (MAŞ-) ve mesai fişleri (MS-) Kâr-Zarar'da atölye bölümüne sayılmıyordu: bölüm maaşı 0, \"çift başı gerçek\" maliyet ve bölüm işçilik gideri boş görünüyordu. Artık bölümün maaşına, aylık verimine ve gider kartına girer."] },
  { surum: "1.744.30", tarih: "20.11.2026", eklenen: [], degisen: ["Atölye İçi Bölümler (maaşlı bölümler, mesai katsayıları) Tanımlar › Ürün yerine Tanımlar › Üretim sekmesinde, Prosesler'in altında."], duzeltilen: [] },
  { surum: "1.744.29", tarih: "20.11.2026", eklenen: ["Mamul stok kartında Tedarikçi ve \"Satın alınan ürün (reçetesiz)\" işareti (ürün açarken de). İşaretli üründe Reçete / Maliyet / Kapasite sekmesi yok, maliyet alış fiyatından; siparişte reçete uyarısı çıkmaz; hammadde ihtiyacına girmez; planlamada üretilmez, satın almaya gider (tedarikçisi hazır gelir)."], degisen: [], duzeltilen: [] },
  { surum: "1.744.28", tarih: "20.11.2026", eklenen: [], degisen: ["Sipariş › Kalem Ekle: ürün ve renk kutuları aynı boyda; \"+ Renk\" düğmesi renk kutusunun yanında kalır. Yer daralınca asorti / miktar / fiyat grubu bütün olarak alt satıra iner."], duzeltilen: ["Boyut ayarı büyükken asorti \"Uygula\" düğmesi ve asorti adı miktar kutularının üstüne biniyordu (fiş formunda da)."] },
  { surum: "1.744.27", tarih: "20.11.2026", eklenen: [], degisen: ["Sipariş: cari seçilince kalem para birimi carinin kartındaki para birimine geçer (ör. USD çalışılan müşteride kalemler USD girilir). Kalem satırında elle değiştirilebilir; önceden eklenmiş kalemler değişmez."], duzeltilen: [] },
  { surum: "1.744.26", tarih: "20.11.2026", eklenen: [], degisen: ["Stok kartı › Siparişler: siparişe tıklayınca sipariş listesi süzülerek açılmıyor; sipariş üst şeritte kendi sekmesinde açılır."], duzeltilen: ["Stok kartından açılan sipariş kapatılınca stok kartı da kapanmış görünüyordu: artık stok kartına geri dönülür."] },
  { surum: "1.744.22", tarih: "16.11.2026", eklenen: [], degisen: ["Siteden gelen kayıt talebini \"Onayla — cari aç\" ile onaylamak artık tek adım: cari, site hesabı ve talebin kapanışı sunucuda birlikte yapılır — başka bir cihaz aynı talebi işlerse, bağlantı koparsa ya da uygulama kapanırsa boşta cari kalmaz. Cevap alınamazsa düğme \"Tamamla\" olur ve aynı kayıtla yeniden sorar (ikinci cari açılmaz).", "Müşterinin web sitesi girişini oluşturma / değiştirme / kapatma ve siteden gelen kayıt talebini onaylama / reddetme düğmeleri yalnız Yöneticiye görünür (sunucu zaten yalnız Yöneticiye izin veriyordu)."], duzeltilen: [] },
  { surum: "1.744.21", tarih: "14.11.2026", eklenen: [], degisen: ["Cari ekstresi çıktısı (Yazdır / PDF / WhatsApp / e-posta): bedenli fişler açıklamada \"36:1, 37:2…\" yazısı yerine ekrandaki ekstre gibi beden matrisiyle — satır ürün · renk, sütun beden, sonda toplam × birim fiyat. Bedensiz ürünler ve para hareketleri eskisi gibi tek satır; pencere genişledi."], duzeltilen: [] },
  { surum: "1.744.20", tarih: "13.11.2026", eklenen: [], degisen: [], duzeltilen: ["Vitrin düzeltmesinden sonra kalan yanlış \"Başka cihazdan güncellendi: Stok\" bildirimi: \"Standart\" ya da model renkli varyantlarda sunucu renk kimliğini boş döndürdüğü için varyant \"değişmiş\" sayılıyordu. Renk kimliği artık karşılaştırılmaz (renk adı karşılaştırılmaya devam eder). Günlükteki bildirim satırı artık en fazla 3 farkı birlikte yazar."] },
  { surum: "1.744.19", tarih: "13.11.2026", eklenen: ["Tanımlar › Ürün › Sezonlar: sipariş sezonları tanımlanır, Aktif / Pasif yapılır. Sipariş formunda sezon bu listeden seçilir; pasif sezon yeni siparişte çıkmaz, eski siparişlerde ve listedeki süzgeçte görünmeye devam eder. Siparişlerde daha önce yazılmış sezonlar tek tıkla tanımlara eklenir."], degisen: [], duzeltilen: ["Kimse değiştirmediği hâlde her stok kaydından sonra çıkan \"Başka cihazdan güncellendi: Stok\" bildirimi: ürünler tablosunda uygulamanın tanımadığı bir sütun (web sitesinin vitrin işareti) açılışta okunup değişiklik kontrolünde okunmadığı için ürün \"değişmiş\" sayılıyordu. Bu tür sütunlar artık karşılaştırmada yok sayılır."] },
  { surum: "1.744.18", tarih: "12.11.2026", eklenen: ["Tanımlar › Web Sitesi › E-posta bildirimi: web sitesinden yeni sipariş talebi ya da müşteri kaydı gelince belirlenen adreslere e-posta gider (sunucudan, 5 dakikada bir; uygulama kapalıyken de). E-postada müşteri, model · renk · beden çiftleri, toplam, ödeme şekli ve not; fiyat ve şifre gitmez. \"Deneme gönder\" ve son bildirimler listesi. Sunucu kurulumu: supabase-site-bildirim-fonksiyonu.ts + site-bildirim.sql."], degisen: [], duzeltilen: [] },
  { surum: "1.744.17", tarih: "12.11.2026", eklenen: ["Günlük: \"urunler: 1 güncellendi\" yerine kayıt başına ne değiştiği — ör. \"Ürün güncellendi — Bot (No 101): 1 renk eklendi: Lacivert · 2 beden eklendi: 42, 43 · satış fiyatı: 900 → 950 · kapak resmi eklendi\". Ürünlerde renk, beden, stok miktarı, stok hareketi, kapak / renk resmi, fiyat ve öteki alanlar; carilerde ve siparişlerde hareket / kalem ve alanlar. Görsel verisi yazılmaz."], degisen: [], duzeltilen: [] },
  { surum: "1.744.16", tarih: "11.11.2026", eklenen: ["Günlük kayıtlarında cihaz kimliği, cihaz tarifi, sürüm ve işlemi tetikleyen yol; tanım birleştirmelerinde okunur özet (\"renkler 2, ölçüler 3\")."], degisen: ["Oturum kapalıyken (giriş ekranı, çıkış, oturum düşmesi) ve veriler eksik yüklendiyse sunucuya hiçbir yazma gitmez; bekleyen kayıtlar giriş yapılınca gönderilir. Kuyrukta beklerken çıkış yapılırsa gönderim durur.", "Otomatik tanım yazmaları (işçilik gider kartı tamamlama, kod / stok no onarımı, logo küçültme, yöneticisiz liste) ve bekleyen tanım kaydı, bağlantı geri gelince / uzun süre arka planda kalınca önce sunucudan güncel tanımları okur; okunamazsa yazmaz."], duzeltilen: ["Eski tanım kopyası başka cihazın eklediği / değiştirdiği renk, ölçü, kombinasyon gibi tanımları geri alabiliyordu (tanımlar artık taban üstünden üç yönlü uzlaştırılır; sayfa yenilense de bekleyen kaydın tabanı saklanır).", "Tanımlar sunucudan okunamadığında birleştirilmemiş kopya gönderiliyordu."] },
  { surum: "1.744.15", tarih: "11.11.2026", eklenen: ["Tanımlar › Görünüm › Etiket yazıcısı: basılan etiket kayık çıkıyorsa sağa/sola ve aşağı/yukarı milimetre düzeltmesi (bu cihaza kaydedilir) ve çerçeveli deneme etiketi. Bütün barkod / kutu / koli / parça etiketlerine uygulanır."], degisen: [], duzeltilen: [] },
  { surum: "1.744.14", tarih: "11.11.2026", eklenen: ["Reçete renk eşleşmesinde pozisyon satırına (1. Renk, 2. Renk…) açıklama: etiketin yanındaki \"+ açıklama\" ile yazılır, o pozisyonun bütün renklerine uygulanır; dokununca düzenlenir, × ile silinir. Pozisyon ve renk eşleşmesi değişmez."], degisen: [], duzeltilen: [] },
  { surum: "1.744.13", tarih: "11.11.2026", eklenen: [], degisen: ["Reçete renk eşleşmesinde renk sütunu başlığın uzunluğu kadar genişler; uzun renk adları \"…\" ile kesilmez, tablo sığmazsa sağa kaydırılır."], duzeltilen: [] },
  { surum: "1.744.12", tarih: "11.11.2026", eklenen: [], degisen: [], duzeltilen: ["Kayıttan sonra yanlış \"Başka cihazdan güncellendi: Stok\": sunucunun kendi tuttuğu oluşturma zamanı (açılışta okunur, tazelemede okunmaz) içerik değişikliği sanılıyordu. Aynı sayının sayı / yazı hâli de artık aynı sayılır."] },
  { surum: "1.744.11", tarih: "10.11.2026", eklenen: [], degisen: [], duzeltilen: ["Ödeme & Tahsilat: cariye girilen tahsilat / ödeme kasaya ve cariye işleniyor ama \"Son tahsilat ve ödemeler\" listesinde görünmüyordu (sunucunun verdiği TH- / ÖD- fiş numaraları tanınmıyordu). Ödeme raporunda ve Fişler ekranında ÖD- ödemeleri tahsilat sayılıyordu; düzeldi."] },
  { surum: "1.744.10", tarih: "08.11.2026", eklenen: ["\"Başka cihazdan güncellendi\" notu günlükte hangi kaydın hangi alanının farklı çıktığını da yazar (değer yazmaz)."], degisen: [], duzeltilen: ["Tek cihazla çalışırken kayıttan ~12 sn sonra yanlış \"Başka cihazdan güncellendi: Stok\" çıkıyordu: görseli olmayan üründe ekrandaki boş görsel listesi bulutun boş alanından farklı sayılıyordu.", "Elle indirilen JSON yedeğinde teklifler yoktu; artık var ve dosyadan geri yüklenince teklifler de gelir."] },
  { surum: "1.744.9", tarih: "07.11.2026", eklenen: [], degisen: ["Proses silmeden önce, proses hiçbir yerde kullanılmıyorsa da onay sorulur."], duzeltilen: ["Tanımlar › Üretim › Prosesler: dar ekranda (tablet) satırın sağındaki aşağı taşı ve sil düğmeleri kesiliyordu; satır artık alt satıra kayar, düğmeler her zaman görünür."] },
  { surum: "1.744.8", tarih: "04.11.2026", eklenen: [], degisen: ["Üretim silme sunucuda tek işlemde yapılır: fişler iptal edilir ve üretim silinir, ya da hiçbiri (sunucuda uretim_sil kuruluysa).", "Fiş kesilmeden yazılmış eski hareketi olan çöp kaydı (ürün / cari) geri yüklenmez; kayıt çöpte kalır."], duzeltilen: ["Eski (fiş kesilmeden yazılmış) hareketi olan üretim silinince üretim kaydı gidiyor, hareketleri sunucuda geçerli kalıyordu; artık ya tamamı yapılır ya hiçbir kayıt değişmez.", "Fişsiz eski cari hareketi olan üretim silinmez; sebep söylenir.", "Başka cihazın az önce yazdığı ve ekranda görünmeyen hareketi olan üretim sessizce silinmez."] },
  { surum: "1.744.7", tarih: "03.11.2026", eklenen: [], degisen: ["Sipariş silmede hata iletisi \"iptal edilemedi\" yerine \"silinemedi\" der."], duzeltilen: ["Fişleri silinmiş (iptal edilmiş) sipariş silinemiyordu (KR002); artık silinir. İptal edilmemiş fişi olan sipariş yine silinmez, iptal edilmiş olarak kalır."] },
  { surum: "1.744.6", tarih: "03.11.2026", eklenen: [], degisen: ["Cari ekstrenin sade görünümünde bedenli fişler beden matrisiyle gösterilir (fiyat ayrıntısı Detaylı görünümde).", "Stok kartı hareketlerinde çok bedenli fiş tek renkli olsa da matrisle açılır; tek renk ve tek bedenli (bedensiz) fiş tek satır kalır.", "Gün sonu Excel'inde fiş, stok ve üretim hareketleri beden matrisi."], duzeltilen: ["Stok kartı hareket matrisinde bedenler küçükten büyüğe sıralanır."] },
  { surum: "1.744.5", tarih: "03.11.2026", eklenen: [], degisen: ["Gün sonu raporunda (ekran, PDF, e-posta) alış/satış fiş kalemleri, stok hareketleri ve üretim hareketleri beden matrisiyle gösterilir: satırda ürün ve renk, sütunlarda bedenler, sonda toplam."], duzeltilen: [] },
  { surum: "1.744.4", tarih: "02.11.2026", eklenen: ["Satış siparişini aşan teslimde Yönetici gerekçe yazarak onay verebilir; onay fişe kaydedilir. Yönetici dışında sipariş fazlası yine teslim edilmez."], degisen: [], duzeltilen: ["Sipariş kalemleri kaydedilirken bağlı siparişin başlığı aynı anda düzenlenince oluşan sunucu kilitlenmesi giderildi.", "Sürüm kapısı açıkken otomatik gün sonu raporu durmaz.", "Önceden iptal edilmiş siparişe bağlı eski kayıtlar yeniden düzenlenebilir."] },
  { surum: "1.744.3", tarih: "02.11.2026", eklenen: ["Eski istemcilerin yazmasını durduran sunucu sürüm kapısı (geçişte ayrıca etkinleştirilir)."], degisen: ["Sipariş teslim durumu güncel kalemlerden sunucuda hesaplanır.", "Sipariş iptalinde üretim, koli ve rezervasyon bağları birlikte çözülür."], duzeltilen: ["Aynı çekin iki cihazdan eşzamanlı tahsili engellenir; fiş iptali çek ve kasa kaydını birlikte geri alır.", "Farklı alanları değiştirilen sipariş kalemlerinin gönderilmeyen alanları artık silinmez.", "Bakiyeli kasa/banka hesabı kapatılamaz; geçmişin para birimi değiştirilemez."] },
  { surum: "1.744.2", tarih: "02.11.2026", eklenen: [], degisen: ["Sipariş iptal durumu ve fiş bağlarının çözülmesi sunucuda aynı işlemde kaydedilir."], duzeltilen: ["İptal edilmiş siparişe yeni fiş yazılması ve bayat ekranın iptal durumunu geri açması engellenir."] },
  { surum: "1.744.1", tarih: "01.11.2026", eklenen: [], degisen: ["Fiş defteri kullanılan sistemde tam yedek geri yükleme kapalıdır; mevcut kayıtlar değiştirilmeden uyarı gösterilir."], duzeltilen: ["Sunucu ayarı doğrulanamadığında geri yükleme eski sisteme aitmiş gibi başlayabiliyordu; artık veri değiştirilmeden durur."] },
  { surum: "1.744.0", tarih: "02.11.2026", eklenen: ["\"İnceleme gerekiyor\" şeridi: sunucunun veri kuralı gereği reddettiği değişiklik (ör. teslimi olan kalemi silmek, iptal edilmiş siparişin hareketini yeniden bağlamak) burada sebebiyle görünür; kendiliğinden yeniden gönderilmez, \"Yeniden dene\" ya da (Yönetici) \"Yerel hâli bırak, sunucudakini al\" ile kapanır. Reddedilen hâlin kopyası günlüğe yazılır."], degisen: ["Teslim geçmişi olan sipariş kalemi silinemez, başka kalemle birleştirilemez; ürünü, rengi ve bedeni değişmez; miktarı teslim edilenin altına inemez — sunucu da reddeder.", "Teslimi olan, zaten iptal edilmiş sipariş silinmez; iptal edilmiş olarak kalır.", "Sunucu bir satırı reddettiğinde aynı tablonun öteki değişiklikleri gönderilir (eskiden hepsi beklemede kalıyordu)."], duzeltilen: ["Sunucunun kural reddi \"Buluta yazma yetkisi yok — giriş yapılmamış\" diye görünüyor ve dakikada bir yeniden gönderiliyordu.", "Bekleyen kalemler birleştirilince teslimli kalemin teslimi sahipsiz kalıyordu.", "İptal edilmiş sipariş silinince teslim geçmişi sahipsiz kalıyordu."] },
  { surum: "1.743.0", tarih: "01.11.2026", eklenen: ["Gün sonu raporunda karşılanan bölümü: hareketi olmayan karşılanan (hayalet — sıfırlanmaz, yalnız raporlanır), stok hareketleriyle uyuşmayan karşılanan ve gün içinde bir fiş işleminin düzelttiği önceden var olan farklar."], degisen: ["Sipariş kaleminin karşılananı artık sunucuda, o kaleme bağlı geçerli stok hareketlerinden hesaplanır (teslim ve teslim iptalinde). Ekrandaki değer sunucunun döndürdüğü değerle güncellenir: miktarı aşan teslim (ör. 20'lik kaleme 24) teslimi yapan cihazda da hemen görünür."], duzeltilen: ["Eski sürümle açık kalmış bir cihazdan aynı anda yapılan teslimler karşılananı eksik gösterebiliyordu (stoktan 10 çıkıp karşılanan 5); yanıtı kaybolmuş bir iptalin tekrarı karşılananı eski değere çekebiliyordu."] },
  { surum: "1.742.3", tarih: "31.10.2026", eklenen: [], degisen: ["Fiş sistemi açıkken sipariş kaleminin karşılanan miktarını uygulama artık kendisi yeniden hesaplayıp yazmaz; yalnız teslim ve teslim iptali (sunucuda) değiştirir.", "Miktarı aşan teslimde fazla adet sipariş kaydında da görünür (20'lik kaleme 24 teslim → karşılanan 24)."], duzeltilen: ["Başka cihazda yapılan teslim, bu cihazda siparişi düzenleyince ya da eski veriyle açık kalan ekran yüzünden geri alınmış gibi görünebiliyordu (karşılanan eski değere dönüyordu)."] },
  { surum: "1.742.2", tarih: "31.10.2026", eklenen: [], degisen: [], duzeltilen: ["İki kullanıcı aynı sipariş kalemine aynı anda teslim yapınca karşılanan miktar birinin teslimini kaybediyordu (stoktan 10 çıkıyor, karşılanan 5 görünüyordu). Karşılanan artık sunucuda güncel değere eklenir; teslim iptali de aynı şekilde düşer.", "Aynı kayıt iki kez aynı anda gönderilince ikincisi \"kaydedilemedi\" hatası alıyordu (kayıt doğruydu); artık ilk numarayı alır."] },
  { surum: "1.742.1", tarih: "31.10.2026", eklenen: [], degisen: ["İlk açılıştaki kurulum sihirbazı artık proses adımı içermiyor (dört adım: firma, ölçüler, renkler, bitir); hazır proses şablonu eklenmez, prosesleri Tanımlar › Üretim'den kendi sıranızla girersiniz."], duzeltilen: [] },
  { surum: "1.742.0", tarih: "31.10.2026", eklenen: ["Kural provası (test/kural-provasi.js): bütün senaryolar fiş defteri kurulu sunucuya karşı koşar; kurallar açılınca reddedilecek eski yol yazmaları listelenir."], degisen: ["Tanımlar › Kapasite › demirbaş \"Satın alındı\" sunucu fişiyle (AF) yazılır.", "Sipariş iptalinde fişlerin sipariş bağı sunucuda çözülür (yalnız bağ alanları; miktar, tutar, fiyat değişmez), fiş başlığına not düşer.", "Tanımlar › Bakım › Kodsuz Mamul Renkleri: renk varyant düzeyinde değişir; stok hareketlerine dokunulmaz."], duzeltilen: [] },
  { surum: "1.741.0", tarih: "31.10.2026", eklenen: ["Fişler ekranında Virman, Gider, Gelir ve Çek Tahsili çipleri: cari ayağı olmayan sunucu fişleri (VRM / GD / GL / ÇT) artık listede; fiş açılınca hangi kasadan / bankaya ne kadar girip çıktığı görünür.", "Gün sonu raporuna (sunucudan gönderilen) \"Fiş defteri denetimi\" bölümü: fişsiz cari / kasa satırı, satırsız fiş, iptal edilmiş fişin geçerli satırı, başlık tutarı ≠ satırlar; günün kesilen ve iptal edilen fişleri. Veritabanının kendisine bakar (stok-v2/editor/20-gece-denetimi.sql kurulunca)."], degisen: ["Virman fişinin tutarı tek ayak (iki ayağın toplamı değil). İptal edilmiş fiş ve fişi olmayan eski kasa hareketleri listeye girmez."], duzeltilen: [] },
  { surum: "1.740.0", tarih: "31.10.2026", eklenen: ["Ay başı maaş tahakkuku artık kendiliğinden yazılmaz: üstte \"Maaş tahakkuku bekliyor\" şeridi çıkar (ay, personel, toplam); Onayla deyince her personele maaş fişi (MAŞ-…) kesilir. Sonra ile şerit bu oturum için kapanır."], degisen: ["Tek fiş defteri — 11. adım: sunucuda fiş defteri kuruluyken uygulama kendiliğinden kayıt YAZMAZ — fişsiz harekete numara verilmez, fiş defterine \"otomatik\" kayıt kurulmaz (30 Ekim'deki eski fişlerin geri gelmesinin kaynağı), açılışta açılış göçü, peşin ödeme yönü / eksik alan onarımları ve Genel+Resmi ikiz birleştirme çalışmaz. Bütün kayıtlar fişle, kullanıcı işlemiyle."], duzeltilen: [] },
  { surum: "1.739.0", tarih: "31.10.2026", eklenen: ["Tek fiş defteri — 10. adım: Sevkiyat Merkezi'nde irsaliye bilgisi sunucu fişinde fişin başlığına yazılır (satır değiştirilmez)."], degisen: ["Fişler ekranı ve Sevkiyat Merkezi sunucu fişlerinin türünü tanır (TH tahsilat, ÖD ödeme, MS maaş/mesai, ÇC çek cirosu, ÜRT üretim girişi / çıkışı / işçilik); önce \"Diğer\" görünüyorlardı.", "Sevkiyat Merkezi ve Alış / Satış ekranındaki fiş paneli kayıt sonucunu bekler: fiş kesilemezse panel açık kalır. Fiş formunda Kaydet'e yanıt beklenirken ikinci kez basmak ikinci fiş kesmez (her ekranda)."], duzeltilen: ["Çek tahsilinin fişi (kasa / banka satırı) iptal edilince çek \"Tahsil Edildi\" kalıyordu; artık bir önceki durumuna döner."] },
  { surum: "1.738.0", tarih: "31.10.2026", eklenen: ["Tek fiş defteri — 9. adım: çek eklemek (cariye tahsilat / ödeme işleyen), ciro (ÇC), iade (Çİ) ve tahsil (ÇT) birer fiş; cari ya da kasa satırı ile çekin yeni hâli TEK işlemde yazılır. Cari kartından girilen çekli hareket de çek kaydıyla aynı fişte. Personel kartındaki mesai MS fişi; aynı ayın mesaisinin ikinci kez yazılması yine engelli. Yazılamazsa form / pencere açık kalır. Tahsile verme ve karşılıksız (satır doğurmayan) işlemler bugünkü gibi."], degisen: [], duzeltilen: [] },
  { surum: "1.737.0", tarih: "31.10.2026", eklenen: [], degisen: ["Tek fiş defteri — 8. adım: sunucuda kesilmiş bir fişin satırı (kasa / banka hareketi, gelir / gider kartı hareketi, cari ekstresindeki hareket) silinince satır tek başına silinmez; fiş BÜTÜN iptal edilir — virmanın iki ayağı, makbuzun cari ve kasa satırı, bağlı fiş birlikte; iz kalır. Böyle bir fişin satırı düzenlenmez: silin (iptal) ve doğrusunu yeniden girin. Virman ve gider kaydının bildiriminde de \"Geri al\" var."], duzeltilen: [] },
  { surum: "1.736.0", tarih: "31.10.2026", eklenen: ["Tek fiş defteri — 7. adım: Kasa & Banka › Virman iki ayağıyla TEK fiş (VRM-…); Ödeme & Tahsilat › gelir / gider kartına ödeme GL / GD fişi; Banka Excel aktarımında her satır kendi fişini alır (carili satır TH / ÖD makbuzu, kartlı satır GL / GD). Numarayı sunucu verir; yazılamazsa form dolu kalır. Banka Excel'de yazılamayan satır seçili kalır, özet kaç satırın yazılamadığını söyler; aktarım sürerken düğme kapalı."], degisen: [], duzeltilen: [] },
  { surum: "1.735.0", tarih: "31.10.2026", eklenen: ["Tek fiş defteri — 6. adım: cari kartından girilen tahsilat, ödeme ve ürünsüz alış / satış; Ödeme & Tahsilat ekranındaki kısa form; sipariş kartından ödeme — numarayı sunucu verir (TH / ÖD / AF / SF), cari satırı ile kasa / banka satırı TEK işlemde yazılır. Bildirimde \"Geri al\" var (fişi iptal eder). Elle yazdığınız belge numarası fişin ek bilgisinde saklanır."], degisen: [], duzeltilen: ["Cari kartından girilen tahsilat / ödemede cari satırı ile kasa satırı ayrı ayrı yazılıyordu; biri yazılıp öteki yazılamayabiliyordu. Artık ikisi birlikte yazılır ya da hiçbiri; yazılamazsa form açık ve dolu kalır, ekranlar \"kaydedildi\" demez. Kaydet'e iki kez basmak iki makbuz kesmez."] },
  { surum: "1.734.0", tarih: "31.10.2026", eklenen: ["Tek fiş defteri — 5. adım: Stok › Bağımsız Stok Girişi / Çıkışı MNL-…, ürün kartındaki defter düzeltmesi ve Açılış fişi ACL-… numarasını sunucudan alır; fiş ve satırları tek işlemde yazılır. Açılış fişi artık ürün başına değil TEK fiş. Yazılamazsa hiçbir şey değişmez: bağımsız giriş formu açık ve dolu kalır, yeniden denenebilir; yanıt beklenirken ikinci basış ikinci fiş kesmez."], degisen: [], duzeltilen: [] },
  { surum: "1.733.1", tarih: "31.10.2026", eklenen: ["Tek fiş defteri — 4. adım: iş verirken önceki ara proses kendiliğinden tamamlanıyorsa hammadde çıkışı ve işçiliği kendi üretim fişini (ÜRT-…) alır; iş verme (yeni atama) aynı işlemde yazılır. Ardışık birden çok ara proses varsa her biri ayrı fiş (her biri ayrı geri alınır); biri yazılamazsa öncekiler iptal edilir, hiçbir şey değişmez. Numune üretimi NUM-… fişini sunucudan alır, hammadde çıkışıyla tek işlemde. İkisinde de çift basış ikinci fiş kesmez."], degisen: [], duzeltilen: [] },
  { surum: "1.733.0", tarih: "31.10.2026", eklenen: ["Tek fiş defteri — 3. adım: üretim teslimi TEK fiş (ÜRT-…, numarayı sunucu verir). Bir teslimde hammadde çıkışı, mamul girişi, artan iade, ek malzeme ve fasoncu işçiliği eskiden beş ayrı fiş numarası alıyordu; artık hepsi bir fişin satırları ve atamanın teslimiyle (kısmi kalan, tamir işi) birlikte tek işlemde yazılır — yazılamazsa hiçbir şey değişmez, iş ustada açık kalır. Satırın türü (çıkış, giriş, iade, ek malzeme, işçilik) satırda saklanır. Teslimi geri almak ve üretimi silmek fişi iptal eder (satırlar silinmez, iz kalır)."], degisen: [], duzeltilen: [] },
  { surum: "1.732.1", tarih: "30.10.2026", eklenen: ["Tek fiş defteri — 2. adım: sipariş teslimi (sevk / alış girişi) sunucuda tek işlemde kesilir; fiş, stok, cari ve siparişin karşılananı birlikte yazılır. Numarayı sunucu verir (SF / AF); birden çok siparişin kalemleri aynı fişle kapanabilir; yazılamazsa hiçbir şey değişmez ve okutulan koli listede kalır. Teslim bildiriminde \"Geri al\" var (fişi iptal eder)."], degisen: [], duzeltilen: [] },
  { surum: "1.732.0", tarih: "30.10.2026", eklenen: ["Tek fiş defteri — 1. adım: alış ve satış fişi (peşin kısım bağlı tahsilat/ödeme makbuzuyla) sunucuda tek işlemde kesilir, numarayı sunucu verir; geri alma fişi iptal eder. Sunucuda fiş defteri kuruluysa (Supabase 18. adım) çalışır; kurulu değilse bugünkü yol. Fiş, stok satırları, cari satırı, sipariş kaleminin karşılananı ve peşin kısmın makbuzu (kasa + cari) ya hepsi birlikte yazılır ya hiçbiri; yazılamazsa ekranda hiçbir şey değişmez. Tedarikçinin belge numarası fişin ek bilgisinde saklanır."], degisen: [], duzeltilen: [] },
  { surum: "1.731.3", tarih: "30.10.2026", eklenen: [], degisen: [], duzeltilen: ["Açılışta stok fiş defterinden önce yükleniyordu; hareket toplayıcı her fişi henüz boş defterle karşılaştırıp \"otomatik\" kayıt olarak yeniden kuruyor (zaman = açılış anı, kullanıcı boş, kalemler yalnız hareketten) ve buluta yazıyordu. Veri sıfırlamadan sonra eski 5 fişin geri gelmesi buydu. Artık toplanan hareketler açılış bitince gerçek defterle süzülür; başka cihazdan gelen stok deftere toplanmaz."] },
  { surum: "1.731.2", tarih: "30.10.2026", eklenen: ["Yeni cari açarken bütün bilgiler girilebiliyor: WhatsApp, e-posta, resmi ünvan, vergi dairesi, TCKN, il/ilçe, e-fatura, fiyat grubu, logo/fotoğraf, renk; personelde barkod kodu ve bağlı prosesler. Önce cariyi kaydedip kartını düzenlemek gerekiyordu. Personelde \"Kod ata\" ile proses seçince sıradaki barkod kodu gelir. Personel maaş/bölüm ve site erişimi kayıttan sonra kartta."], degisen: [], duzeltilen: [] },
  { surum: "1.731.1", tarih: "30.10.2026", eklenen: [], degisen: ["Finans › Gelir / Gider › Genel Gider: gider kartı seçicisi açılır liste yerine yazınca daralan arama kutusu; kartın grubu yanında soluk yazıyla görünür, kalem eklenince kutu boşalır."], duzeltilen: [] },
  { surum: "1.731.0", tarih: "30.10.2026", eklenen: [], degisen: ["Tanımlar › Ürün alt sekmelere ayrıldı: Renkler, Beden & Boyut, Asortiler, Birimler, Ürün Tipleri, Fire Sebepleri, Atölye Bölümleri, Fiyat Grupları, Özel Kodlar. Bölümlerin içeriği aynı, yalnız yerleri ayrı; Tanımlarda arama yazılıyken bütün bölümler birlikte görünür."], duzeltilen: [] },
  { surum: "1.730.1", tarih: "29.10.2026", eklenen: [], degisen: ["Fiş kesme yetkisi: stok satırı artık stok yetkisi olmayan ama cari, muhasebe ya da tanımlar kaydetme yetkisi olan kullanıcının fişinde de yazılır (v1'de olduğu gibi)", "Buluta Aktar (ilk göç) ve yeni firma kurulum dosyası yeni yapıya geçildikten sonra kapalı — yanlış veri yazmasınlar"], duzeltilen: ["Bulut açılışta okunamadıysa Kasa & Banka ve listeler (teklif, fatura, koli, görev, model, fiş defteri, mesaj) eski yerel kopyayı buluta basıyordu — başka cihazın düzeltmesi geri dönebilir, silinen geri gelebilirdi. Artık yazılmaz, bekleyenlere düşer", "Sohbette mesaj gönderilirken gelen yoklama, arka arkaya ikinci mesajda ilk mesajı silebiliyordu", "Sunucu ayarı okunamadığında yazmalar eski yola gidip yarım kalıyordu; artık bekletilir ve ayar yeniden okunur", "Sunucu arşivinden geri yükleme yeni yapıda çalışmıyordu (cari hareketi, sipariş kalemi, iş ataması artık yeni kapıdan; stok varyantı / hareketi için açık uyarı)", "Sunucu: kurulum dosyası yeniden çalıştırılırsa fiş işlemi kasa ve sipariş satırını sessizce atlayabiliyordu; bir modülde geri dönüldükten sonra açık cihazların yazması kayboluyordu; yetkisiz kullanıcı giriş ayarını değiştirip sunucu yetkisini aşabiliyordu — hepsi kapatıldı (Supabase 15. adım)", "Sayfalı okumada eşit tarihli hareketler sayfa sınırında kayabiliyordu; sıra kesinleşti"] },
  { surum: "1.730.0", tarih: "29.10.2026", eklenen: ["Teklif, fatura, koli, görev, model, fiş defteri ve mesajlar tek kapıdan (yeniden kurulumun 5. adımı): Supabase'de geçiş yapılınca bu listeler tek bir belge değil, her kayıt ayrı satır. Her cihaz yalnız KENDİ değişikliğini gönderir — aynı anda yazan iki cihaz (iki kişi aynı anda mesaj atar, biri teklif öteki fatura keser) birbirinin kaydını ezemez, eski listeli cihaz başkasının kaydını silemez. Silinen kayıt silinmez, iptal edilir (iz kalır). Toplu iptal kilidi: bir yazma listenin yarısını götüremez"], degisen: [], duzeltilen: [] },
  { surum: "1.729.1", tarih: "29.10.2026", eklenen: [], degisen: [], duzeltilen: ["Tanımlar ekranına üretim listesi verilmiyordu (v1.713.0'dan beri): Bakım › Bulut sayımı Üretim ve İş atamasını 0 gösteriyor, Veri Tutarlılık Denetimi her rezervasyonu \"silinmiş üretimin rezervasyonu\" sayıyordu. Veri yerindeydi; yanlış olan bu ekranın gördüğüydü. Üretim listesi verilmezse denetim artık bu kuralı çalıştırmaz, sayım \"bilinmiyor\" der"] },
  { surum: "1.729.0", tarih: "29.10.2026", eklenen: ["Kasa & Banka tek kapıdan (yeniden kurulumun 4. adımı): Supabase'de geçiş yapılınca Kasa & Banka tek bir belge değil; hesaplar, hareketler ve çekler ayrı satırlar. Her cihaz yalnız KENDİ değişikliğini gönderir — bayat ya da boş listeli bir cihaz (24 Ekim telefondaki \"0 hesap\") artık başka cihazın hesabını, hareketini silemez. Silinen hareket ve çek silinmez, iptal edilir (iz kalır); kaldırılan hesap pasife alınır", "Tahsilat, ödeme, hareket düzeltme / silme (cari karşılığıyla), sipariş ödemesi, peşin fiş ve fiş geri almada kasa satırı cari (ve stok) satırlarıyla TEK sunucu işleminde yazılır — biri yazılıp öteki düşemez", "Toplu iptal kilidi: bir kayıt hareketlerin ya da çeklerin yarısını, ya da hesapların hepsini birden kaldıracaksa yazma durur, buluta dokunulmaz"], degisen: [], duzeltilen: ["Veri Tutarlılık Denetimi iptal edilmiş siparişi \"Sipariş karşılananı hareketlerle uyuşmuyor\" diye ciddi bulgu sayıyordu (SAT-1023). İptal teslim fişine dokunmaz, yalnız bağı çözer; karşılanan tarihçe olarak kalır — iptal edilmiş sipariş bu iki kontrolde artık sayılmaz", "Bulut sayımı: Ürün varyantı stok v2 geçişinden beri \"okunamadı (HTTP 400)\" diyordu (varyantlar artık görünüm, id sütunu yok) — düzeltildi. Fark olan tabloda HANGİ kaydın farklı olduğu ve o kaydın bu cihazda bekleyen bir silmesi olup olmadığı da yazılıyor"] },
  { surum: "1.728.0", tarih: "29.10.2026", eklenen: ["Sipariş kalemleri ve üretim atamaları tek kapıdan (yeniden kurulumun 3. adımı): Supabase'de geçiş yapılınca bu iki tabloya yalnız sunucu işlemi yazar. Sipariş sevkinde, siparişe bağlı fişte, üretim tesliminde, ara proseste ve fiş geri almada stok, cari, sipariş kalemi (karşılanan) ve üretim ataması TEK işlemde yazılır — biri düşüp öteki kalamaz. Veri taşınmaz; geçiş ve geri dönüş anlık"], degisen: [], duzeltilen: [] },
  { surum: "1.727.0", tarih: "28.10.2026", eklenen: ["Cari v2 (yeniden kurulumun 2. modülü): Supabase'de cari v2 geçişi yapılınca cari hareketleri tek kapıdan yazılır; silinen hareket silinmez, iptal edilir (iz kalır). Alış/satış fişi, sipariş sevki, üretim teslimi ve silmesi, ara proses ve fiş geri alma: stok ve cari satırları TEK sunucu işlemiyle gider — biri düşüp öteki kalamaz. Geçiş yapılmadıkça bugünkü yol aynen sürer"], degisen: [], duzeltilen: [] },
  { surum: "1.726.0", tarih: "28.10.2026", eklenen: ["Stok v2 köprüsü (yeniden kurulumun 1. modülü): Supabase'de stok v2 kurulup geçiş yapılınca stok kayıtları buluta fiş ve satır olarak, TEK bir sunucu işlemiyle gider — biri düşerse hiçbiri yazılmaz, ağda düşüp yeniden gönderilen kayıt stoğu iki kez değiştirmez. Renk ve beden buluta kimlikle bağlanır: ad değişikliği stok satırı silip yazmaz. Silinen hareket silinmez, iptal edilir (iz kalır). Geçiş yapılmadıkça bugünkü yol aynen sürer"], degisen: [], duzeltilen: [] },
  { surum: "1.725.1", tarih: "28.10.2026", eklenen: ["Buluta gönderilemeyen kayıt ayrıntısında (şeritteki çipe dokunun) Yönetici için \"Bu cihazdakini bırak, buluttan yükle\": günlerce gidemeyen yazma, ne bırakılacağı sayıyla gösterilip onaylanarak bırakılır; sayfa buluttaki hâlle açılır, günlüğe düşer"], degisen: ["\"Failed to fetch\" hatası artık düşen isteği yazar (yöntem, tablo, gövde boyutu, adres uzunluğu)", "Buluta toplu ekleme/güncelleme 400 satırın yanında ~900 KB ile de bölünür (görselli ürün satırları tek istekte onlarca MB edebiliyordu)"], duzeltilen: [] },
  { surum: "1.725.0", tarih: "28.10.2026", eklenen: ["Tanımlar › Bakım › Sunucu arşivi: tek parça tablonun (Kasa & Banka, teklifler, koliler…) eski görüntüsü özetiyle görülür ve bugünkü hâlle birleştirilerek geri getirilir — o tarihten sonra girilen kayıtlar kaybolmaz"], degisen: ["Kasa & Banka, teklifler, koliler, faturalar, görevler, modelhane, mesajlar ve fiş defteri buluta yazılırken önce buluttaki hâl okunup üç yönlü birleştirilir: başka cihazın eklediği/değiştirdiği kayıt silinmez, açılışta bulutu okuyamamış cihaz boş listeyle bulutu ezemez; bulut okunamazsa yazma bekletilir ve yeniden denenir"], duzeltilen: ["Telefonda 24 Ekim'den beri süren \"Buluta gönderilemeyen kayıt: Stok kartları\": renk kodlamasının ağda düşen yazması \"Yeniden dene\"de toplu silme kilidine takılıyordu (renk adı değişimi silme sayılıyordu) ve ekranda eski \"Failed to fetch\" kalıyordu. Kilit artık ürün başına net kaybı sayar; yeniden adlandırma geçer, gerçek toplu silme yine durur. Engel olursa ekrandaki sebep güncellenir"] },
  { surum: "1.724.2", tarih: "24.10.2026", eklenen: [], degisen: [], duzeltilen: ["Gün sonu raporu e-postası Gmail'de ham MIME metni olarak geliyordu: posta kütüphanesi uzun Türkçe konuyu 76. karakterde bölüyor, başlıklar orada bitiyordu. Konu artık ASCII ve en çok 60 karakter (gün sonu ve sipariş/teklif e-postası). Supabase'de `gun-sonu` ve `eposta` fonksiyonları yeni dosyalarla yeniden yapıştırılmalı"] },
  { surum: "1.724.1", tarih: "24.10.2026", eklenen: [], degisen: [], duzeltilen: ["Büyük yazmalar (305 renk dönüştürme gibi) telefonda \"Failed to fetch\" ile düşüyordu: binlerce satır tek istekte, silmeler satır başına ayrı istekle gidiyordu. Artık ağ hatasında istek 3 kez yeniden denenir, ekleme/güncelleme 400 satırlık parçalarla gider, bileşik anahtarlı silmeler (varyant) ürün+renk başına tek istekte toplanır"] },
  { surum: "1.724.0", tarih: "24.10.2026", eklenen: [], degisen: [], duzeltilen: ["Tanımlar › Bakım › Kodsuz Mamul Renkleri dönüştürmesi stokta kayıt olmuyordu: yüzlerce varyantın adı değişince eski satırların silinmesi toplu silme kilidine takılıyor, stok yazması düşüyor (sipariş/üretim/koli/teklif yazılmış kalıyordu). Kullanıcının onayladığı yeniden adlandırma artık kilit izniyle yazılır; aracı yeniden çalıştırmak yeter", "Tanımlar'da renk adı ve ölçü adı değiştirme de aynı kilide takılabiliyordu (yaygın renk/ölçü); izinle yazılır"] },
  { surum: "1.723.0", tarih: "24.10.2026", eklenen: [], degisen: ["Teklif artık Siparişler › Sipariş ekranının üst sekmesi (Liste · Raporlar · Teklif); menüdeki ayrı \"Teklif\" kalktı. Kayıtlı açık \"Teklif\" sekmesi Sipariş'e katlanır"], duzeltilen: [] },
  { surum: "1.722.0", tarih: "24.10.2026", eklenen: ["Teklif › PDF indir, WhatsApp'tan gönder, E-posta ile gönder — sipariş kartındaki yolların aynısı"], degisen: ["Teklif yazdır çıktısı sipariş çıktısıyla birebir: model model resimli bloklar, renk × ölçü matrisi, adet / birim / tutar, satır notları, genel toplam; KDV açıksa KDV dipnotu; geçerlilik cümlesi"], duzeltilen: [] },
  { surum: "1.721.0", tarih: "24.10.2026", eklenen: [], degisen: ["Tanımlar › Model Rengi: kartlar çerçeveli, en çok ~9 satır boyunda kaydırmalı kutuda; çipler ve arama üstte sabit", "Tanımlar › Renkler (ve diğer tanım listeleri): satırlar en çok ~12 satır boyunda kaydırmalı; başlık ve süzgeç satırı sabit"], duzeltilen: [] },
  { surum: "1.720.0", tarih: "24.10.2026", eklenen: [], degisen: ["Teklif › açılan teklif artık sipariş kartının aynısı: resimli ürün kutusu, renk satırları × ölçü matrisi, adet / birim / tutar, satır notları (tedarik \"Durum\" sütunu ve sipariş eylemleri yok)"], duzeltilen: [] },
  { surum: "1.719.0", tarih: "24.10.2026", eklenen: [], degisen: ["Tanımlar › Model Rengi: \"1. Renk / 2. Renk…\" seçimi 100+ renkli açılır liste yerine yazdıkça süzülen kutu — sipariş formu ve ürün kartındaki pozisyon kutularıyla aynı"], duzeltilen: [] },
  { surum: "1.718.0", tarih: "24.10.2026", eklenen: ["Tanımlar › Model Rengi: liste grup çipleri (Tümü / 1 Renkli / 2 Renkli… / Mükerrer) ve kod-ad araması; kod sırasıyla"], degisen: ["Model Rengi bölümü toparlandı: ekleme formu tek satır, tanımlı liste tam genişlikte sık kartlar (ekrana sığdığı kadar sütun) — tek renkli model rengi sayısı arttıkça ekranı doldurmasın"], duzeltilen: [] },
  { surum: "1.717.0", tarih: "24.10.2026", eklenen: ["Tanımlar › Bakım › Kodsuz Mamul Renkleri: düz adlı mamul renklerini listeler, ne olacağını gösterir; onayla hepsini Tanımlar'da 1 renkli model rengi açıp varyant, reçete, hareket, harici barkod, sipariş, üretim, koli ve teklif kalemlerinde yeniden adlandırır (yalnız Yönetici, iki adımlı onay)"], degisen: ["Mamul ürüne eklenen HER renk model rengi olur (\"1058 - Taba Süet\"): ürün kartındaki renk ekleme ve \"renk aç\" sorusu, yeni stok formu — sipariş/teklif formuyla aynı kural. Hammadde renkleri değişmedi"], duzeltilen: ["Aynı ürünün renkleri yarı kodlu yarı düz kalıyor, barkod/reçete/asorti düz adlıyı başka renk sayıyordu"] },
  { surum: "1.716.0", tarih: "23.10.2026", eklenen: [], degisen: ["Teklif girişi artık sipariş formunun kendisi (tam ekran): aramalı ürün ve renk seçimi, ölçü matrisi, asorti, barkod okutma, satır notları, ambalaj, kayıt para birimi, defter — siparişte ne varsa teklifte de var; ek olarak \"Geçerlilik Tarihi\" alanı. Düzenleme de aynı formda. Dönüştürmede kalemler notlarıyla, ambalajıyla birebir siparişe geçer"], duzeltilen: [] },
  { surum: "1.715.0", tarih: "23.10.2026", eklenen: [
    "Siparişler › Teklif: müşteriye fiyat teklifi — müşteri, tarih, geçerlilik, teslim, kalemler (ürün · renk · ölçü · miktar · fiyat; fiyat kuraldan önerilir), not; TKL- numarası",
    "Teklif durumları: Hazırlanıyor → Gönderildi → Siparişe dönüştü / Reddedildi; geçerliliği geçen açık teklif \"Süresi doldu\" görünür",
    "\"Onaylandı — siparişe dönüştür\": kalemler birebir kopyalanıp satış siparişi (SAT-) açılır, planlama/rezervasyon oradan yürür; teklifte sipariş no, siparişte teklif no bağı kalır",
    "Teklif yazdırma (firma başlığı, müşteri, kalemler, KDV, geçerlilik), kopyalama, düzenleme, çöp kutusuna silme ve geri yükleme",
    "Teklifler ayrı tabloda (teklifler.sql — Supabase'de çalıştırılmalı); yedek ve değişiklik yoklamasına dahil",
  ], degisen: [], duzeltilen: [] },
  { surum: "1.714.0", tarih: "19.10.2026", eklenen: ["Yazma sonrası doğrulama: ürün/varyant/stok hareketi, cari/cari hareketi, sipariş/kalem, üretim/iş ataması ve rezervasyon tablolarında yazma bitince buluttaki satır sayısı geri okunur (satır inmez, yalnız sayı); bu cihazdakinden azsa üstte kırmızı \"Bulutta eksik\" şeridi çıkar ve günlüğe \"YAZMA DOĞRULAMA\" düşer. Bulutta fazla olması (başka cihaz eklemiş) uyarı değildir"], degisen: [], duzeltilen: [] },
  { surum: "1.713.1", tarih: "19.10.2026", eklenen: [], degisen: [], duzeltilen: ["Üretim teslimi, iş verme ve ölçü/renk adı değiştirme, rezervasyon defterini ekranın o anki (bayat olabilen) kopyasından bütün liste hâlinde yazıyordu; az önce silinmiş üretimin rezervasyonları buluta geri gelebiliyordu. Artık hesaplanan fark güncel listeye uygulanır, silinmiş satır geri gelmez"] },
  { surum: "1.713.0", tarih: "19.10.2026", eklenen: ["Veri denetimi: \"Silinmiş üretimin rezervasyonu duruyor\" bulgusunda \"Yetim rezervasyonları sil\" düğmesi (onaylı, günlüğe yazar)"], degisen: ["Üretim numarası taşıyan rezervasyon, o üretim artık yoksa talebe sayılmaz (Depo / Stok Durumu / ihtiyaç); silinen üretimin talebi ekranda kalmaz"], duzeltilen: ["Planlama, rezervasyonları bayat listeye ekleyip az önce silinmiş üretimin rezervasyonlarını buluta geri getirebiliyordu — artık güncel listeye ekler"] },
  { surum: "1.712.1", tarih: "19.10.2026", eklenen: [], degisen: ["Bulut sayımı Tanımlar › Bakım sekmesinde (Çöp Kutusu'nun altında kalmıştı)"], duzeltilen: ["Tanımlar'a rezervasyon listesi geçirilmiyordu: Veri denetimi \"Silinmiş üretimin rezervasyonu duruyor\" bulgusunu hiç göremiyor, bulut sayımı rezervasyonu 0 sayıyordu"] },
  { surum: "1.712.0", tarih: "19.10.2026", eklenen: [
    "Toplu silme kilidi: bir yazmada bir tablodan (üretim, stok hareketi, cari hareketi…) 20 ve üstü kayıt silinecek ve bu eldekinin yarısı ya da fazlasıysa yazma durur, buluta dokunulmaz, günlüğe \"TOPLU SİLME ENGELLENDİ\" düşer ve şerit çıkar. Sıfırlama, çöp boşaltma ve onaylı yedek geri yükleme açık izinle geçer",
    "Yedek geri yüklemede silinecekler önce sayılır ve yazılır (\"Üretim: 30 kayıt silinecek…\"); kilidi aşan silme için ayrıca onay istenir",
    "Tanımlar › Bakım › Bulut sayımı (Yönetici): her tablonun bu cihazdaki / buluttaki kayıt sayısı ve son 30 günde sunucu arşivine düşen silinmiş satır sayısı — \"veri gitti mi, cihaz mı eksik okudu?\"",
    "Sunucu arşivi: tablo seçilince tarihten beri silinen satırların tamamı (en çok 5000) okunur ve \"geri yükle\" ile olduğu gibi buluta geri yazılır (onaylı, günlüğe yazar, sonra sayfa yenilenir)",
    "Veri denetimi: \"Silinmiş üretimin fişi defterde geçerli duruyor\" bulgusu ve \"Defterde iptal işaretle\" düğmesi (yalnız defteri işaretler, günlüğe yazar)",
  ], degisen: [], duzeltilen: ["Üretim silinince fiş defterindeki fişleri iptal işaretlenmiyordu — denetim \"Fiş defterinde var, stokta yok\" diye silinen üretimin hareketlerini listeliyordu (10032)"] },
  { surum: "1.711.1", tarih: "19.10.2026", eklenen: ["Veri denetimi: \"Silinmiş üretimin fişi defterde geçerli duruyor\" bulgusu ve \"Defterde iptal işaretle\" düğmesi (yalnız defteri işaretler, günlüğe yazar)"], degisen: [], duzeltilen: ["Üretim silinince fiş defterindeki fişleri iptal işaretlenmiyordu — denetim \"Fiş defterinde var, stokta yok\" diye silinen üretimin hareketlerini listeliyordu (10032)"] },
  { surum: "1.711.0", tarih: "19.10.2026", eklenen: ["Kılavuz baştan yazıldı: 33 konu (sipariş, planlama, proses planlama, üretim, atölye ekranı, stok, sevkiyat, alış/satış, cari, kasa, çek, fişler; tanımlar, prosesler, kapasite, demirbaş, kullanıcılar, fason/bölüm, cari tipleri, reçete/maliyet, gelir-gider, üretim raporu, finans raporu, güvenlik)", "Her konuda uygulamadan alınmış ekran görüntüsü (kilavuz/ klasörü, sanal firma verisiyle); PDF'te de resimler", "Kılavuzda \"Hepsini aç\" ve konu numaraları"], degisen: [], duzeltilen: [] },
  { surum: "1.710.0", tarih: "19.10.2026", eklenen: ["Tanımlar › Bakım › Üretim adım sırası denetimi: önceki adım teslim etmeden sonraki adıma iş verilmiş üretimleri listeler (salt okunur)"], degisen: [], duzeltilen: [] },
  { surum: "1.709.4", tarih: "19.10.2026", eklenen: [], degisen: [], duzeltilen: ["Üretim listesinde aşama etiketi geri almadan sonra yanlış adımı gösteriyordu (Kesim verilmemişken Kampre) — artık ilk tamamlanmamış adım"] },
  { surum: "1.709.3", tarih: "19.10.2026", eklenen: [], degisen: [], duzeltilen: ["Adım adım kuralı: ara prosesten (ör. Kampre) sonraki adıma, ara prosesten önceki adım (ör. Kesim) teslim edilmeden iş verilebiliyordu — artık önceki asıl adımın teslim ettiği kadar verilir"] },
  { surum: "1.709.2", tarih: "19.10.2026", eklenen: ["Barkod ekranı Alabileceğim işler: kişiye planlanan iş üstte ve \"Size planlandı\"; başkasına planlıysa adıyla not"], degisen: [], duzeltilen: [] },
  { surum: "1.709.1", tarih: "19.10.2026", eklenen: [], degisen: ["Sipariş Planlama: Üret ve Satınalma panelleri de kendi içinde kayan çerçevede"], duzeltilen: [] },
  { surum: "1.709.0", tarih: "19.10.2026", eklenen: ["Üretim kartı: proses sırası gelince \"Planlandı: <cari>\" etiketi ve Kime alanı planlanan cariyle dolu", "Barkod atölye ekranı: kişi girişinde \"Bana planlanan işler\" (sırası gelen / önceki proseste)"], degisen: ["Proses Planlama: plan iş vermez, işi yapacak cariyi ayırır (seçici \"Cari seçilmedi\", İşi ver düğmesi \"Kart\")"], duzeltilen: [] },
  { surum: "1.708.0", tarih: "19.10.2026", degisen: ["Üretim kartı: tamamlanan prosesin hammaddesi tek matriste (hammadde · renk × beden, çıkan ve beklenen, eksik turuncu)"], eklenen: ["Proses Planlama: planlanan işe personel atanır; her kişinin kuyruğu ayrı birikir, süre kişinin saatlik adedi ve çalışma saatinden (yoksa makine kapasitesinden), başlıkta kişi kişi gün"], degisen: [], duzeltilen: [] },
  { surum: "1.707.0", tarih: "19.10.2026", eklenen: ["Sipariş Planlama: satırları tikleyip \"Seçilenleri üret\" (siparişler için üretim doğrudan açılır) ya da \"Satın almaya gönder\" (Satınalma paneline toplu)"], degisen: ["Bekleyen ve Planlanmış sekmeleri kalktı: Bekleyen kendi içinde kayan çerçevede, Planlanmış altında ikinci çerçeve", "Üretim Raporu: özet kartı artık \"Biten üretim (stoğa giren)\" — son proseste teslim alınan; altında proses proses biten çift"], duzeltilen: [] },
  { surum: "1.706.0", tarih: "18.10.2026", eklenen: ["Üretim › Üretim Raporu: günlük/haftalık/aylık dönem, anlık özet (açık üretim, personelde olan), proses hedef–gerçekleşen–oran–hurda–bekleyen, personelin gün gün teslim aldığı çift, açık üretimlerin proses proses ilerlemesi", "Proses günlük hedefi rapordan girilir; boşsa makine kapasitesinden hesaplanır"], degisen: [], duzeltilen: [] },
  { surum: "1.705.0", tarih: "18.10.2026", eklenen: ["Makine/kalıp/bıçak alımı: Tanımlar › Kapasite \"Satın alındı\" ya da cari Alış (ürünsüz) formunda demirbaş seçimi; tedarikçiye fişli Alış hareketi", "Amortisman: alım tutarı girilen ay sayısına bölünüp her ay Gelir/Gider'de Makine/Kalıp/Bıçak Amortismanı olarak", "Ürün maliyetine demirbaş payı: alım ÷ ömür (çift); ürün kartı Kapasite bağı ya da kalıp kartında Ürün bağla"], degisen: [], duzeltilen: [] },
  { surum: "1.704.1", tarih: "18.10.2026", eklenen: ["Tanımlar › Kapasite proses sekmeleri: makine, kalıp/bıçak ve elemanlar prosese göre süzülür; yeni makine açık prosesle doğar; prosese eleman ekleme"], degisen: [], duzeltilen: [] },
  { surum: "1.704.0", tarih: "18.10.2026", eklenen: ["Planlama › Proses Planlama: her proses ayrı sekme; Bekleyen (verilmemiş adımlar) ve Planlanan çerçeveleri, tikle toplu planla, sıra değiştir, plandan çıkar", "Planlananlarda kapasiteden gün, birikimli süre ve bitiş tahmini (pazar çalışılmaz)"], degisen: [], duzeltilen: [] },
  { surum: "1.703.2", tarih: "18.10.2026", eklenen: [], degisen: [], duzeltilen: ["Tam ekran cari kartının başlığı sekme şeridinin altında kalıyordu"] },
  { surum: "1.703.1", tarih: "18.10.2026", eklenen: ["Kalıp/bıçakta Adet: boşsa makinenin tüm adetlerinde ortak, girilirse aynı anda o kadar makinede çalışır"], degisen: [], duzeltilen: [] },
  { surum: "1.703.0", tarih: "18.10.2026", eklenen: ["Tanımlar › Kapasite: makine/teçhizat (adet, günlük saat, saatlik adet), kalıp/bıçak (makineye bağlı, beden beden saatlik adet), eleman çalışma saatleri", "Ürün kartı › Kapasite: her proses için makine + kalıp/bıçak seçimi, bedene göre günlük adet"], degisen: [], duzeltilen: [] },
  { surum: "1.702.0", tarih: "18.10.2026", eklenen: ["Tanımlar'da ayrı E-Fatura & KDV sekmesi (Firma'dan taşındı)"], degisen: ["Bilgi bildirimleri üst ortadan sol alta taşındı (sekmeleri örtmesin)"], duzeltilen: ["Cari kartı açılınca başlığı üst menü ve sekme şeridinin altında kalıyordu"] },
  { surum: "1.701.0", tarih: "18.10.2026", eklenen: ["Tanımlar › Firma › Cari Tipleri: özel tip ekleme, adını ve hangi ana tip gibi davranacağını değiştirme (o tipteki cariler de güncellenir), kullanılmayan tipi silme"], degisen: ["Cari listesinde özel tip sekmesi yalnız o tipte cari varsa görünür"], duzeltilen: [] },
  { surum: "1.700.0", tarih: "18.10.2026", eklenen: ["Cari tipi \"Fasoncu\" hazır seçenek: fason usta — teslimde işçilik cariye alacak", "Personel cari kartında \"Personel bilgileri\": bölüm, aylık maaş, işe başlangıç, aylık çalışma saati, saat ücreti", "Mesai: ay seçip hafta içi / Cumartesi / Pazar saatleri girilir; saat ücreti × kat ile hesaplanır, ayrı MESAI fişi olarak personele yazılır ve bölümün işçilik gider kartına düşer", "Tanımlar › Atölye İçi Bölümler: mesai katları ve varsayılan aylık çalışma saati"], degisen: ["Teslimde işçiliğin cariye mi bölüme mi yazılacağını önce kişi belirler: Fasoncu → cariye; bir bölümde kayıtlı personel → bölüm tahakkuku; ikisi de değilse eski kural (prosesin bölümü)"], duzeltilen: [] },
  { surum: "1.699.0", tarih: "18.10.2026", eklenen: ["Kullanım Kılavuzu: \"PDF (bu bölüm)\" ve \"PDF (tümü)\" düğmeleri — kapak (firma, bölüm, sürüm, tarih), numaralı konular; bir konu iki sayfaya bölünmez; arama varken eşleşen konular indirilir"], degisen: [], duzeltilen: [] },
  { surum: "1.698.0", tarih: "18.10.2026", eklenen: ["Kullanım Kılavuzu: sağ üstteki kitap ikonundan açılır; Çalışan (sipariş, iş verme/teslim, sevkiyat, tahsilat, stok giriş/çıkış) ve Yönetici (Tanımlar, yetkiler, fason/iç üretim ve maaş, reçete/maliyet, cari tipleri, gelir/gider karşılıkları, raporlar, güvenlik) bölümleri; aranabilir, adım adım"], degisen: [], duzeltilen: [] },
  { surum: "1.697.0", tarih: "18.10.2026", eklenen: ["Fişlerin gelir / gider karşılığı panelinde her atölye içi bölüm için \"<Bölüm> maaşları\" satırı (kart değiştirilebilir); bölümü ya da kartı olmayan maaş fişi karşılıksız sayılır", "Fişler: maaş fişinin altında bağlı gider kartı (→ Kesimhane işçiliği) ya da uyarı"], degisen: [], duzeltilen: [] },
  { surum: "1.696.1", tarih: "18.10.2026", eklenen: [], degisen: ["\"Buluta yazılamadı\" uyarısına dokununca hatanın tam metni açılır (telefonda da okunur)"], duzeltilen: ["Uyarı, aynı tablo sonra başarıyla yazılsa da elle kapatılana kadar kalıyordu — geçici kesinti sürekli hata gibi görünüyordu; artık sonraki başarılı yazmada kendiliğinden kalkar"] },
  { surum: "1.696.0", tarih: "18.10.2026", eklenen: ["Gelir / Gider: \"Satışlar\" gelir grubu (600) açılır, \"Satış gelirleri\" kartı oraya taşınır (bir kez; sonra elle taşınan karta dokunulmaz)"], degisen: [], duzeltilen: [] },
  { surum: "1.695.1", tarih: "18.10.2026", eklenen: [], degisen: [], duzeltilen: ["Gelir / Gider: gelir kartlarının (Satış gelirleri gibi) toplamı ve grup toplamı eksi görünüyordu — her kart gider gibi sayılıyordu; artık kart kendi yönünde artı"] },
  { surum: "1.695.0", tarih: "18.10.2026", eklenen: ["Gelir / Gider › \"Fişlerin gelir / gider karşılığı\" paneli toplandı: başlıktan açılır/kapanır (kapalı başlar, özet: kaç bağlı, kaç karşılıksız), arama kutusu yazdıkça satırları süzer, iki sütunlu sıkı liste", "Satış fişleri \"Satış gelirleri\" gelir kartına, alış fişleri \"Alışlar (mal ve hammadde)\" gider kartına bağlanır (otomatik açılır, Gelir / Gider panelinden değiştirilebilir); kart ekstresinde fiş başına bir satır; karşılıksız fiş uyarısı satış/alışı da sayar"], degisen: ["Kâr/Zarar değişmez: satış zaten satış geliri, alış satılınca SMM olarak sayılıyor — çift sayım olmasın diye karta yazılan satış/alış Kâr/Zarar'a ayrıca eklenmez"], duzeltilen: [] },
  { surum: "1.694.0", tarih: "18.10.2026", eklenen: ["Bağımsız Stok Girişi/Çıkışı fişleri (MNL-) gelir/gidere bağlanır: bütün ürünlerin girişleri tek gelir kartına (\"Stok girişi (sayım fazlası)\"), çıkışları tek gider kartına (\"Stok çıkışı (fire / sayım eksiği)\"); kartlar otomatik açılır, Gelir / Gider panelinden değiştirilebilir; tutar birim fiyatla; kart ekstresinde fiş başına bir satır", "Kâr/Zarar: bağımsız stok girişi Diğer gelir, çıkışı gider kartının grubunda", "Ara proseslere de işçilik gider kartı otomatik açılır ve bağlanır; Tanımlar › Ara Prosesler satırında kart seçici"], degisen: [], duzeltilen: [] },
  { surum: "1.693.0", tarih: "18.10.2026", eklenen: ["Her prosese \"<Proses> işçiliği\" gider kartı otomatik açılıp bağlanır (açılışta mevcut prosesler, yeni proses eklenince o); hammadde çıkışına \"Üretim hammadde gideri\"; aynı adlı kart varsa o kullanılır, elle kurulan bağa dokunulmaz", "Tanımlar › Prosesler: her proses satırında gider kartı seçici"], degisen: [], duzeltilen: [] },
  { surum: "1.692.0", tarih: "18.10.2026", eklenen: ["Gelir / Gider › \"Üretim fişlerinin gider karşılığı\": her prosesin işçiliği bir gider kartına (ör. Kesim → Kesim işçiliği), üretim hammadde çıkışı bir gider kartına bağlanır; bağ geçmiş fişler için de geçerli, kart ekstresinde ve toplamında görünür; karşılığı olmayan fiş sayısı uyarısı"], degisen: ["Kâr/Zarar: prosesi karta bağlı işçilik \"Üretim işçiliği\" yerine kartının grubunda gider olarak sayılır (toplam değişmez); hammadde çıkışı SMM içinde olduğundan ikinci kez eklenmez"], duzeltilen: [] },
  { surum: "1.691.2", tarih: "18.10.2026", eklenen: [], degisen: ["Üretim › işi verirken \"Kime\" personel seçimi İşi Ver düğmesinin hemen solunda (hammadde tablosunun altında)"], duzeltilen: [] },
  { surum: "1.691.1", tarih: "18.10.2026", eklenen: [], degisen: [], duzeltilen: ["Tanımlar › Renkler: Ürün Stok ve açıklama eklenince dar ekranda renk adı kutusu eziliyor, ad görünmüyordu — satır sarar, ad en az 140px"] },
  { surum: "1.691.0", tarih: "17.10.2026", eklenen: ["Stok kartı: değiştirilebilir Stok Kodu (yeni ürün formu ve kart düzenleme; ürünler arasında tekil; aramada bulunur, kart başlığında görünür) — barkoddaki stok no ayrı ve değişmez", "Tanımlar › Renkler: her renge \"Ürün Stok\" işareti ve açıklama alanı; Ürün Stok'ta renk eklerken yalnız işaretli renkler listelenir (hiç işaretli yoksa hepsi)", "Reçete: hammaddeye sonradan renk eklenmişse kartta uyarı + her model rengi için hammadde rengi seçimi, aynı adlıları tek düğmeyle eşleme"], degisen: ["Reçete: \"geçmişten\" renk önerisi prosesi dikkate alır (aynı hammadde aynı proseste hangi renkle kullanıldıysa o; proses değişince yeniden önerilir)", "Maliyet dökümü: fiyatı 0 olan hammadde satırı kırmızı zeminde, \"fiyat yok\" yazar", "Reçeteye hammadde eklerken renk eşleştirme seçicilerinde arama kutusu (yazdıkça süzülür, tek sonuç kalınca seçilir)", "Hammaddenin malzeme tipi sonradan değiştirilince mevcut renkleri de yeni tipe bağlanır"], duzeltilen: [] },
  { surum: "1.690.0", tarih: "17.10.2026", eklenen: ["Cari tipi seçicisinde \"+ Yeni tip…\": ad ve hangi tip gibi davranacağı (Müşteri / Tedarikçi / Her İkisi / Personel) seçilir; özel tip cari listesinde kendi sekmesinde ve kartta etiket olarak görünür, siparişte/fişte ana tipi gibi çalışır"], degisen: [], duzeltilen: [] },
  { surum: "1.689.0", tarih: "16.10.2026", eklenen: ["Tanımlar › Kullanıcılar: \"Görebileceği bilgiler\" kutuları — ilk madde Finans raporları (Finans Raporu/Gün Sonu, Gelir / Gider, Ödeme & Tahsilat raporu, anasayfa alacak/kasa/çek özetleri); yönetici dışındakiler için varsayılan kapalı", "Onay sistemi aç/kapa ayarı (varsayılan kapalı)"], degisen: ["Form çerçeveleri soluk (üst şerit tonunda, 1px); aramalı seçicilerde (müşteri, ürün) kutu içinde ikinci çerçeve çıkmıyor", "Asorti Uygula düğmesi dolu ana düğme", "Onay sistemi kapalıyken yetkisiz kullanıcı silme/düzenleme düğmelerini görmez (Kasa & Banka, gelir/gider kart hareketleri); yine de denerse \"yetkiniz yok\" der, istek oluşmaz"], duzeltilen: [] },
  { surum: "1.688.10", tarih: "16.10.2026", eklenen: [], degisen: ["Yeni sipariş girişi tam ekran açılır (düzenleme gibi)", "Sipariş listesi çerçeveli kutuda kayar; tarih süzgeci gg.aa biçimini tanır", "Anasayfa › Son İşlemler: siparişlerde cari adı ve tutar; saati olmayan kayıtta uydurma 03:00 yerine yalnız tarih; gelir/gider kaydı saatini taşır"], duzeltilen: ["Fişler süzgeç kutuları <label> olduğu için gizli ekrandaki \"Tutar\" etiketi çek formunun alanı sanılıyordu (v1.688.9)"] },
  { surum: "1.688.9", tarih: "16.10.2026", eklenen: ["Fişler: tür, fiş no, cari, tarih, sipariş, defter ve tutar için ayrı süzgeç kutuları (tarih gg.aa; tutar >, <, aralık)"], degisen: ["Fiş listesi çerçeveli kutuda kayar, süzgeç satırı üstte sabit"], duzeltilen: [] },
  { surum: "1.688.8", tarih: "16.10.2026", eklenen: ["Depo › Alış / Satış: fiş aynı ekranda bölünmüş panelde açılır, carinin açık siparişleri için Siparişten seç listesi açık gelir (Ekle: koli / asorti / beden, birden fazla satır); \"Pencerede aç\" eski yol"], degisen: ["Son alış/satış fişleri: çerçeveli, kaydırmalı tablo — her sütunda süzgeç; tutar ve defter sütunu"], duzeltilen: ["Alış / Satış › son fişler listesi hiç dolmuyordu (cari hareketinde olmayan bir alana bakıyordu)"] },
  { surum: "1.688.7", tarih: "16.10.2026", eklenen: ["Depo › Sevkiyat › Sevk et: sipariş kalanı renk × beden matrisinde, her hücrede stok (yetmeyen kırmızı); başlıkta kalan ve stokta sevk edilebilir toplam", "Sevk fişi: Siparişten seç listesi açık gelir — satırın Ekle'si ile koli / asorti / beden olarak, birden fazla satır; kısayol: stoktakilerle ya da kalanın tümüyle doldur"], degisen: [], duzeltilen: ["Sevk et boş fiş açıyordu (0 kalem); kalanlar okunmaz tek paragraftı"] },
  { surum: "1.688.6", tarih: "16.10.2026", eklenen: [], degisen: [], duzeltilen: ["Anasayfa › Son İşlemler: cariye bağlı olmayan kasa/banka hareketleri (gelir/gider kartı ödemeleri, virman, elle giriş) hiç görünmüyordu", "Kullanıcısı olmayan eski kayıtların özeti \"— —\" yerine \"Kullanıcı yok\" yazar"] },
  { surum: "1.688.5", tarih: "16.10.2026", eklenen: ["Kasa & Banka › Tüm hareketler: her sütunun altında arama kutusu (tarih gg.aa, tutar >, <, aralık)"], degisen: ["Kasa & Banka hesap hareketleri ve Tüm hareketler listesi çerçeveli kutuda kayar, başlık + süzgeç üstte sabit"], duzeltilen: [] },
  { surum: "1.688.4", tarih: "16.10.2026", eklenen: [], degisen: ["Gelir / Gider: grup başlıkları tıklayınca açılır/kapanır (kapalı başlar, başlıkta kart sayısı ve toplam; açık gruplar cihazda hatırlanır)", "Finans Raporu: stok ürün başına tek satır (renk/beden kırılımı yok; değer renk/beden başına hesaplanıp toplanır)", "Gün Sonu ekranı: her liste çerçeveli, kaydırmalı ve sütun süzgeçli (e-posta/PDF aynı)"], duzeltilen: [] },
  { surum: "1.688.3", tarih: "16.10.2026", eklenen: ["Ödeme & Tahsilat › Son tahsilat ve ödemeler: her başlığın altında arama kutusu (raporlardaki gibi; tutar >, <, aralık; tarih gg.aa)"], degisen: ["Liste kendi kutusunda sabit yükseklikte kayar (yatay da), başlık ve süzgeçler üstte sabit"], duzeltilen: [] },
  { surum: "1.688.2", tarih: "16.10.2026", eklenen: ["Ödeme & Tahsilat › Son tahsilat ve ödemeler: Hesap sütunu (işlemin yapıldığı kasa / banka)"], degisen: [], duzeltilen: [] },
  { surum: "1.688.1", tarih: "16.10.2026", eklenen: [], degisen: ["Ödeme & Tahsilat › Son tahsilat ve ödemeler: gelir/gider kartı satırlarında sil düğmesi (Gelir/Gider ekranındaki silmeyle aynı kurallar)"], duzeltilen: ["Kimliği olmayan eski kasa/banka kaydı silinirken aynı hesabın kimliksiz diğer kayıtlarının da gitmesi önlendi"] },
  { surum: "1.688.0", tarih: "16.10.2026", eklenen: ["Gelir/gider kartı girişleri fiş numarası alır (THS-/ODM-, cari tahsilat/ödemeyle aynı sıra)"], degisen: ["Ödeme & Tahsilat › Son tahsilat ve ödemeler: aynı gün içinde fiş numarasına göre sıralı (yeni üstte)", "Gelir / Gider: kart hareketi kartın ekstresinden silinir (dönem kilidi, silme yetkisi/onay, çöp — Kasa & Banka ile aynı); hareketi olan kart silinemez (cari gibi)"], duzeltilen: [] },
  { surum: "1.687.0", tarih: "16.10.2026", eklenen: ["Gün sonu raporu SUNUCUDAN otomatik gönderilir (uygulama kapalı olsa da): Supabase fonksiyonu gun-sonu + gun-sonu.sql zamanlayıcısı; rapor e-postanın içinde ve ek dosyada; 'Sunucudan şimdi gönder (deneme)' düğmesi"], degisen: ["Gün Sonu Raporu ayrı menüden Finans Raporu'nun içine taşındı (Görünüm: Gün Sonu)", "Ödeme & Tahsilat › Son tahsilat ve ödemeler listesinde gelir/gider kartı hareketleri de görünür (Gelir / Gider olarak)", "Gün sonu raporunda stok ürün bazında: miktar, alış fiyatı (son alış ya da kart) ve stok tutarı — renk/beden kırılımı yok; özette stok tutarı"], duzeltilen: [] },
  { surum: "1.686.0", tarih: "16.10.2026", eklenen: ["Finans › Gün Sonu Raporu: günün alış/satış fişleri, tahsilat/ödemeler, kasa/banka hareketleri, üretim (stok hareketleri + proses atamaları) ve diğer stok hareketleri; gün sonu kasa/banka bakiyeleri, portföydeki çekler, cari bakiyeleri ve stok miktarları — Yazdır, PDF ve Excel indir, e-posta; her gün belirlenen saatte otomatik e-posta (Yönetici oturumu)"], degisen: [], duzeltilen: [] },
  { surum: "1.685.0", tarih: "16.10.2026", eklenen: ["Alış/Satış fişinde çift para birimi: defter Muhasebe iken Resmi para birimi + kur (ya da tutar); her cari hareketine Resmi tutar düşer, kayıt tek"], degisen: [], duzeltilen: [] },
  { surum: "1.684.0", tarih: "16.10.2026", eklenen: [],
    degisen: ["Cari kartı tahsilat/ödeme formu Ödeme & Tahsilat ile aynı: tutar kasanın/bankanın biriminde sabit, 'Cariye' (Muhasebe'de Genel + Resmi) para birimi ve kur, açıklama deftere göre"], duzeltilen: [] },
  { surum: "1.683.1", tarih: "16.10.2026", eklenen: [], degisen: ["Tam ekran cari kartı üst menünün altından başlar"],
    duzeltilen: ["Tam ekran cari kartından açılan Alış/Satış fişi (ve ekstre) penceresi kartın altında kalıyordu"] },
  { surum: "1.683.0", tarih: "15.10.2026", eklenen: ["Cari kartı başlığında tam ekran düğmesi (ve sağ tık menüsünde) — kart ekranı kaplar, ✕ ya da Esc ile eski düzene döner"],
    degisen: [], duzeltilen: [] },
  { surum: "1.682.0", tarih: "15.10.2026", eklenen: [],
    degisen: ["Muhasebe defterli tahsilat/ödemede açıklama deftere göre: Genel bakışta Genel karşılığı (ör. 1.000 ₺ → 20 $), Resmi bakışta Resmi karşılığı (1.000 ₺ → 18 €) — ekstre ve son tahsilat/ödemeler listesinde"], duzeltilen: [] },
  { surum: "1.681.0", tarih: "15.10.2026", eklenen: [],
    degisen: ["Ödeme & Tahsilat: para birimi çevrilen kayıtta açıklamaya kasa tutarı ve Genel/Resmi kur karşılıkları ayrı ayrı yazılır; 'Son tahsilat ve ödemeler' listesinde tutar kasanın biriminde", "Ödeme & Tahsilat ve Banka Excel'i: cari ve gelir/gider kartı aynı arama kutusundan seçilir (ayrı kart seçicisi kalktı)"], duzeltilen: [] },
  { surum: "1.680.0", tarih: "15.10.2026", eklenen: [],
    degisen: ["Ödeme & Tahsilat kısa formu: tutar kasanın/bankanın biriminde sabit (değiştirilemez); altında 'Cariye' işlenecek para birimi + kur (her defterde), Muhasebe defterinde ayrıca Resmi"], duzeltilen: [] },
  { surum: "1.679.0", tarih: "15.10.2026", eklenen: [],
    degisen: ["Ödeme & Tahsilat kısa formu, defter Muhasebe iken Banka Excel'i gibi: tutar kasaya giren/çıkan para, altında Genel ve Resmi için ayrı P. tipi + kur (ikisi de kasa tutarından çevrilir)"], duzeltilen: [] },
  { surum: "1.678.0", tarih: "15.10.2026", eklenen: ["Kasa & Banka › Tüm hareketler: Çevrilmiş sütunu — Genel (cari/kart para birimi) ve Resmi tutarları", "Ödeme & Tahsilat ve cari kartı: Genel ve Resmi çevriminde kur kutusu (kur ↔ tutar çift yönlü)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.677.0", tarih: "15.10.2026", eklenen: ["Ödeme & Tahsilat › gelir/gider kartı girişi: P. birimi çevirici — gider Genel'de başka para biriminde (ör. kasa TL, gider USD), defter Muhasebe iken Resmi için ayrıca; Gelir/Gider raporu deftere göre çevrilmiş tutarı kullanır"],
    degisen: [], duzeltilen: [] },
  { surum: "1.676.0", tarih: "15.10.2026", eklenen: ["Ödeme & Tahsilat ve cari kartı tahsilat/ödeme formu: defter Muhasebe iken 'Resmi P. tipi' — Resmi defterde başka para birimi ve tutar (boşsa sistem kuruyla önerilen); tek kayıt", "Banka Excel'i: çevrilen karşı tutar da yazılabilir — kur ondan hesaplanır (çift yönlü)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.675.0", tarih: "15.10.2026", eklenen: ["Banka Excel'i: defter Muhasebe iken Genel ve Resmi için ayrı P. tipi + kur — aynı kayıt Genel'de USD, Resmi'de TL (tek kayıt; Resmi bakiye, ekstre, yaşlandırma ve mutabakat Resmi tutarı okur, Tümü'de çift sayılmaz)"],
    degisen: ["Cari ekstresinde Resmi tutarı farklı kayıtta 'Resmi: …' etiketi"], duzeltilen: [] },
  { surum: "1.674.1", tarih: "15.10.2026", eklenen: ["Banka Excel'i: cari seçilen satırda P. tipi (cariye işlenecek para birimi) ve kur — sistemdeki kurla dolu gelir, değiştirilebilir; cariye çevrilmiş tutar yazılır"],
    degisen: [], duzeltilen: [] },
  { surum: "1.674.0", tarih: "15.10.2026", eklenen: ["Kasa & Banka › Tüm hareketler: kasa ve banka hareketleri tek listede — Kasa/Banka, hesap, Genel/Resmi, Giriş/Çıkış, tarih aralığı ve arama süzgeçleri, para birimi başına toplam", "Ödeme & Tahsilat: cari yerine gelir/gider kartı seçilerek kasa/banka girişi (kira, elektrik, banka masrafı…)"],
    degisen: ["Kasa & Banka ekranında tahsilat/ödeme/serbest kayıt girişi kalktı — giriş Ödeme & Tahsilat'ta; hesaplar arası virman yerinde", "Banka Excel'i: her satırda karşı taraf zorunlu (cari ya da gelir/gider kartı); cari önerisi kendiliğinden seçilmez, 'öneri: … — seç' düğmesiyle uygulanır"],
    duzeltilen: ["Banka Excel'i: açıklamada firmanın kendi adı geçen satır otomatik öneriyle yanlış cariye (New Diamond) işleniyordu", "Banka Excel'i: 'tümünü seç' daha önce aktarılmış satırları da işaretliyordu — ikinci aktarım aynı hareketi iki kez yazardı; artık seçilemez"] },
  { surum: "1.673.1", tarih: "15.10.2026", eklenen: [],
    degisen: ["Banka Excel'i: hareket listesi kendi içinde kayar (başlık ve Aktar düğmesi sabit), düğmede seçili satır sayısı"],
    duzeltilen: ["Banka Excel'i: banka hesabı seçilmeden 'Seçilenleri aktar' sebebi söylemeden pasifti — seçici kırmızı çerçeveli, yanında 'Önce banka hesabını seçin' uyarısı"] },
  { surum: "1.673.0", tarih: "15.10.2026", eklenen: ["Günlük: Matris görünümü (kullanıcı × modül ve gün × kullanıcı işlem sayıları; hücreye tıklayınca o işlemler), tarih (Bugün/7/30 gün) ve kullanıcı süzgeci, akış tablo düzeninde (Zaman · Kullanıcı · Modül · İşlem · Ayrıntı)", "Finans › Cari Mutabakat: dönem sonu bakiyesiyle mutabakat mektubu (cevap bölümlü) — Yazdır / PDF / WhatsApp / E-posta; seçilen carilere toplu PDF ekli e-posta; gönderim carinin kaydında; ayın ilk 10 günü anasayfada hatırlatma kartı"],
    degisen: [], duzeltilen: [] },
  { surum: "1.672.0", tarih: "15.10.2026", eklenen: [
    "Banka Excel'i › Mutabakat: elle girilmiş banka hareketiyle eşleşen ekstre satırı 'sistemde var' (işaretsiz), ekstrenin tarih aralığında sistemde olup ekstrede olmayan hareketler ayrı listede",
    "Sipariş listesinde termin rozeti (X gün gecikti / bugün / X gün kaldı) ve ⏰ Geciken / 7 gün içinde süzgeçleri",
    "Tanımlar › Kullanıcılar › Dönem kapanışı: seçilen gün ve öncesine fiş, cari ve kasa/banka hareketi girilmez, o döneme ait kayıt silinmez (yalnız Yönetici değiştirir)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.671.0", tarih: "15.10.2026", eklenen: ["Ödeme & Tahsilat › Banka Excel'i: banka hesabı seç, ekstreyi (Excel/CSV) yükle, sütunlar kendiliğinden eşlenir; açıklamadaki ünvana göre cari önerilir; carili satır Tahsilat/Ödeme olarak cariye ve bankaya, carisiz satır yalnız bankaya işlenir; aynı satır ikinci kez aktarılmaz"],
    degisen: [], duzeltilen: [] },
  { surum: "1.670.0", tarih: "15.10.2026", eklenen: [],
    degisen: ["Cari kartı › Açık Siparişler & Bakiye: sipariş kalan tutarı siparişteki iskontolu fiyat ve KDV oranıyla (KDV dahil) hesaplanır"], duzeltilen: [] },
  { surum: "1.669.0", tarih: "15.10.2026", eklenen: ["Cari kartı › Açık Siparişler & Bakiye sekmesi: güncel bakiye, açık siparişlerin kalan adet ve tutarı, siparişler bitince oluşacak bakiye"],
    degisen: [], duzeltilen: [] },
  { surum: "1.668.0", tarih: "15.10.2026", eklenen: ["Depo › Sevkiyat › Sevk bekleyen: Sevk et ekranı böler — solda sipariş listesi, sağda (dar ekranda altta) satış fişi; koli okut, siparişten koli ya da beden beden seç, asorti ekle; Fişi kaydet ile kaydedilir"],
    degisen: ["Cari hareketlerinde tahsilat/ödeme satırı rozetin başında TAHSİLAT / ÖDEME yazıyor, tek satırda; kendiliğinden yazılan 'Tahsilat (banka)' açıklaması altta tekrar edilmiyor"], duzeltilen: [] },
  { surum: "1.667.0", tarih: "15.10.2026", eklenen: ["Depo › Sevkiyat: sevk bekleyen siparişler (kalan çift, termin, hazır koli, Sevk et), koli okutarak sevk, irsaliye (plaka, şoför, adres, koli sayısı; yazdır) ve sevkiyat geçmişi", "Depo › Alış / Satış: tip ve cari seç, cari kartındaki fiş ekranı açılır; altında son alış/satış fişleri"],
    degisen: [], duzeltilen: [] },
  { surum: "1.666.1", tarih: "15.10.2026", eklenen: [],
    degisen: ["Sipariş çıktısı, fiş çıktısı ve cari ekstresinde müşteri/tedarikçi adı olarak resmi ünvan (girilmemişse ekrandaki ad)"], duzeltilen: [] },
  { surum: "1.666.0", tarih: "15.10.2026", eklenen: ["Cari kartı › Bilgiler: Resmi ünvan (ör. Fatih Ticaret A.Ş.) — kart başlığında marka adının yanında, cari listesinde ve bütün cari seçicilerde aramada bulunur, e-faturada alıcı adı olarak kullanılır"],
    degisen: [], duzeltilen: [] },
  { surum: "1.665.2", tarih: "15.10.2026", eklenen: ["Ödeme & Tahsilat › Son tahsilat ve ödemeler: defter süzgeci (Tüm defterler / Genel / Resmi / Muhasebe) ve Defter sütunu"],
    degisen: [], duzeltilen: [] },
  { surum: "1.665.1", tarih: "15.10.2026", eklenen: [],
    degisen: ["Ödeme & Tahsilat ekranında kutu çerçeveleri işlem renginde: tahsilat yeşil, ödeme turuncu"], duzeltilen: [] },
  { surum: "1.665.0", tarih: "15.10.2026",
    eklenen: ["Planlama › hammadde ihtiyacı: Stok durumu matrisi — Eksik / Stoğu yetiyor / Stok yok / Eksi kayıt sekmeleri, hammadde+renk satırı × beden sütunu, satır toplamı; eksi kayıtta sebep tahmini satır altında"],
    degisen: ["Eksi stok uzun listesi kaldırıldı (Eksi kayıt sekmesine taşındı)"], duzeltilen: [] },
  { surum: "1.664.0", tarih: "14.10.2026", eklenen: [],
    degisen: ["Bütün ekranlarda giriş kutuları ve açılır listeler renkli kalın çerçeveli (tema vurgu rengi; fiş, cari ödeme ve kasa kendi renginde; tablo hücrelerinde ince)"], duzeltilen: [] },
  { surum: "1.663.5", tarih: "14.10.2026", eklenen: [],
    degisen: ["Satış / alış fişi ve Kasa & Banka ekranlarında da kutular renkli çerçeveli (satış mavi, alış kahve, kasa yeşil)"], duzeltilen: [] },
  { surum: "1.663.4", tarih: "14.10.2026", eklenen: [],
    degisen: ["Cari ödeme/tahsilat formunda tarih, tutar, defter, fiş no, açıklama kutuları işlem renginde kalın çerçeveli"], duzeltilen: [] },
  { surum: "1.663.2", tarih: "14.10.2026", eklenen: [],
    degisen: ["Cari ödeme/tahsilatta kasa/banka seçimi çip yerine renkli açılır liste (kasa / banka gruplu) — hesap sayısı artınca ekranı kaplamasın"], duzeltilen: [] },
  { surum: "1.663.1", tarih: "14.10.2026", eklenen: [],
    degisen: ["Cari kartında Ödeme / Tahsilat formu: önce ödeme şekli ve kasa/banka büyük renkli çiplerle (kasa yeşil, banka mavi), form işlem renginde çerçeveli"], duzeltilen: [] },
  { surum: "1.662.0", tarih: "13.10.2026",
    eklenen: ["Tanımlar › Web Sitesi › Sayfa düzeni: bölümleri sürükleyip sırala, gizle, arka plan rengi / resmi ve yazı rengi; yeni Banner (tam genişlik resim + başlık + düğme) ve Metin + resim blokları (EN/RU çevirili)", "Canlı önizleme: sağda site, kaydedilmemiş hâliyle; masaüstü / telefon genişliği"],
    degisen: [], duzeltilen: [] },
  { surum: "1.661.0", tarih: "13.10.2026", eklenen: [],
    degisen: ["Tanımlar'da Web Sitesi ayarları ayrı sekmede (önce Firma sekmesinin altındaydı)"], duzeltilen: [] },
  { surum: "1.660.0", tarih: "13.10.2026", eklenen: [],
    degisen: ["Menüdeki 'Mamul Stok' ekranının adı 'Ürün Stok' oldu (üst menü, sekme, mobil liste)"], duzeltilen: [] },
  { surum: "1.659.0", tarih: "13.10.2026",
    eklenen: ["Tanımlar › Web Sitesi › 'Site raporu': müşteri başına talep, çift, siparişe dönen (oranıyla), reddedilen, bekleyen, son talep; giriş sayısı, hatalı deneme, son giriş — 7 gün / 30 gün / 90 gün / 1 yıl", "Sitede giriş kaydı (başarılı / hatalı, 180 gün) — site-portal.sql KULLANICI ÇALIŞTIRMALI"],
    degisen: [], duzeltilen: [] },
  { surum: "1.658.1", tarih: "13.10.2026", eklenen: [], degisen: [],
    duzeltilen: ["Sürüm geçmişi penceresi açılmıyordu (v1.654–1.658 kayıtlarında boş alanlar eksikti)"] },
  { surum: "1.658.0", tarih: "13.10.2026",
    eklenen: ["Üst çubukta 🌐 site bildirimi: bekleyen siteden sipariş + kayıt talebi sayısı, yeni gelince uyarı; tıklayınca ilgili ekran", "Site talebini reddederken müşteriye görünen sebep; müşteri Siparişlerim'de talebin onay bekliyor / reddedildi (sebebiyle) / siparişe çevrildi (sipariş no) durumunu görür", "Sitede koleksiyonda arama (model, renk, tip) ve renk başına stok durumu: Stokta / Üretimde / Sipariş üzerine — rakam gösterilmez (site-portal.sql — KULLANICI ÇALIŞTIRMALI)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.657.0", tarih: "13.10.2026",
    eklenen: ["Sitede 'Kayıt ol': firma bilgileri, adres, kullanıcı adı ve şifre — talep olarak düşer", "Cari ekranında 'Siteden gelen kayıt talepleri': Onayla → müşteri carisi açılır (aynı unvan/vergi no varsa ona bağlamak sorulur) ve site hesabı müşterinin seçtiği şifreyle kurulur; Reddet (site-portal.sql §12 — KULLANICI ÇALIŞTIRMALI)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.656.0", tarih: "13.10.2026",
    eklenen: ["Sitede girişsiz herkesin gördüğü vitrin: Tanımlar › Web Sitesi › 'Herkese açık vitrin' galeri resimleri (en fazla 12) + başlık/alt yazı (TR/EN/RU)", "Mamul kartındaki site şeridinde 'Herkese açık yap': model girişsiz ziyaretçiye resim + ad + renklerle görünür, fiyat görünmez (site-portal.sql §11 herkese_acik_vitrin — KULLANICI ÇALIŞTIRMALI)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.655.0", tarih: "12.10.2026",
    eklenen: ["Stok listesindeki her satırda 🌐 SİTEDE rozeti (grup adlarıyla; turuncu = grupsuz)", "Açık mamul kartında adın altında site şeridi: 'Sitede yayınla' + grup çipleri (tıkla → ekle/çıkar) + 'Yeni grup'"],
    degisen: [], duzeltilen: [] },
  { surum: "1.654.0", tarih: "12.10.2026",
    eklenen: ["Sitede yayınlanan ürünün 🌐 SİTEDE rozeti artık ürün kartı AÇIKKEN de adın yanında görünür (önce yalnız kapalı başlıktaydı)."],
    degisen: [], duzeltilen: [] },
  { surum: "1.653.0", tarih: "12.10.2026",
    eklenen: ["Sitede ödeme şekli yalnız işaretli müşteriden istenir: cari kartı › Web sitesi girişi › 'Siparişte ödeme şeklini sorsun' — yeni açılan müşteride açık gelir, mevcut müşterilerde kapalı"],
    degisen: [], duzeltilen: [] },
  { surum: "1.652.0", tarih: "12.10.2026",
    eklenen: ["Site grupları: Tanımlar › Firma › Web Sitesi › 'Site grupları' — grup aç, yayındaki modelleri ve müşterileri toplu ekle; müşteri sitede YALNIZ dahil olduğu grupların modellerini görür. Mamul sağ tık › 'Site grubu: …' ile tek tek ekle/çıkar",
      "Stokta sitede yayınlanan model belirgin: başlıkta 'SİTEDE · grup adları' (grupsuzsa turuncu 'grupsuz')",
      "Fiyatı olmayan model de sitede listelenir ('Fiyat onayda') ve sipariş edilebilir",
      "Siteden gelen talepte ödeme şekli ve fiyatsız satır sayısı görünür; 'İndirim %' girip Siparişe çevir — fiyatlar indirimli, ödeme bilgisi siparişin notunda. Supabase'de site-portal.sql yeniden çalıştırılmalı"],
    degisen: ["Sitede model görünürlüğü artık fiyata değil site grubuna bağlı"], duzeltilen: [] },
  { surum: "1.651.0", tarih: "12.10.2026",
    eklenen: ["Mamul kartı sağ tık › 'Çeviriler (sitede EN / RU)': model adı, mamul tipi ve modelin renkleri İngilizce/Rusça — yabancı müşteri sitede kendi dilinde görür; 'Boşları öner' sık renk/malzeme/tip kelimelerini doldurur (Siyah → Black / Чёрный), değiştirilebilir",
      "Tanımlar › Firma › Web Sitesi › 'Kayıt adlarının çevirisi': bütün renkler, mamul tipleri ve asortiler tek tabloda. ERP ekranları Türkçe kalır. Supabase'de site-portal.sql'deki portal() yeniden çalıştırılmalı"],
    degisen: [], duzeltilen: [] },
  { surum: "1.650.0", tarih: "12.10.2026",
    eklenen: ["Web sitesi çok dilli: Türkçe, İngilizce, Rusça — ziyaretçi sağ üstten seçer (tarayıcı diline göre başlar). Tanımlar › Firma › Web Sitesi'nde TR / EN / RU sekmeleri: karşılama, başlıklar ve 'Nasıl üretiyoruz' kartlarının çevirisi hazır gelir, değiştirilebilir; Türkçesi sonradan değişen çeviride uyarı",
      "Sitede Siparişlerim: her model/renk için beden dağılımı; tanımlı bir asortinin katıysa 'n koli <asorti>'. Supabase'de site-portal.sql'deki portal_hesap yeniden çalıştırılmalı"],
    degisen: [], duzeltilen: [] },
  { surum: "1.649.0", tarih: "12.10.2026",
    eklenen: ["Web sitesi müşteri girişi KULLANICI ADI + ŞİFRE ile: cari kartı › Bilgiler › Web sitesi girişi — 'Giriş bilgisi oluştur' (ünvandan kullanıcı adı önerisi + rastgele şifre), değiştir, erişimi kapat; kaydedince bilgiler ve 'WhatsApp ile gönder'. Şifre sunucuda özetlenir, geri okunamaz; 5 hatalı denemede 15 dk kilit; oturum 30 gün. Supabase'de site-portal.sql yeniden çalıştırılmalı"],
    degisen: ["Müşteri kodu (v1.646) kalktı — eski kodlar artık çalışmaz, müşterilere kullanıcı adı/şifre verilmeli"], duzeltilen: [] },
  { surum: "1.648.0", tarih: "12.10.2026",
    eklenen: ["Web sitesinde müşteri ekranı: kodla giren müşteri 'Hesabım'da güncel bakiyesini, tarih aralığına göre hesap ekstresini (devir + yürüyen bakiye, yazdırılabilir) ve çek/senetlerini; 'Siparişlerim'de siparişlerini (model/renk: sipariş, teslim, kalan; durum) ve siteden gönderip henüz onaylanmamış taleplerini görür",
      "Cari kartı › Web sitesi erişimi: 'Hesabında görünen defter' — Genel, Resmi ya da ikisi ayrı ayrı. Supabase'de site-portal.sql yeniden çalıştırılmalı"],
    degisen: [], duzeltilen: [] },
  { surum: "1.647.0", tarih: "12.10.2026",
    eklenen: ["Tanımlar › Firma › Web Sitesi: sitenin marka adı, logosu (firma logosu), ana rengi, teması (otomatik/açık/koyu), karşılama yazıları, Koleksiyon ve İletişim başlıkları, 'Nasıl üretiyoruz' kartları (ekle/sil/sırala, bölümü gizle), telefon, WhatsApp, e-posta, adres, harita, Instagram ve sayfa altı yazısı — 'Siteye kaydet' ile siteye yansır. Supabase'de site-portal.sql yeniden çalıştırılmalı"],
    degisen: [], duzeltilen: [] },
  { surum: "1.646.0", tarih: "12.10.2026",
    eklenen: ["Web sitesi müşteri portalı: koleksiyon artık yalnız kodla görünür. Cari kartı (müşteri) › 'Web sitesi erişimi': Kod ver / Kopyala / WhatsApp ile gönder / Yeni kod / Erişimi kapat",
      "Müşteri sitede yalnız 'Web sitesinde göster' işaretli VE kendisine (cariye özel ya da fiyat grubunda) fiyatı olan modelleri, kendi fiyatıyla görür; asorti × koli ya da beden beden sepete ekleyip sipariş gönderir",
      "Siparişler › Satış: 'Siteden gelen sipariş talepleri' — Siparişe çevir (formu doldurur, kontrol edip kaydedersiniz) / Reddet. Supabase'de site-portal.sql bir kez çalıştırılmalı"],
    degisen: ["Kodsuz koleksiyon (vitrin) kapatıldı"], duzeltilen: [] },
  { surum: "1.645.15", tarih: "12.10.2026",
    eklenen: ["Ürün kartı sağ tık: 'Web sitesinde göster' (mamul) — işaretli ürünler newdiamond.com.tr koleksiyonunda canlı görünür (ad, tip, renkler, resimler; fiyat ve stok gitmez); listede 'sitede' rozeti. Supabase'de vitrin.sql bir kez çalıştırılmalı"],
    degisen: [], duzeltilen: [] },
  { surum: "1.645.14", tarih: "11.10.2026",
    eklenen: [], degisen: ["Üretim listesinde kapalı kartın tek satırında üretim numarası da (küçük) — bohça etiketi ve aramayla eşleşsin"], duzeltilen: [] },
  { surum: "1.645.13", tarih: "11.10.2026",
    eklenen: ["Anasayfa gösterge panosu: kasa & banka bakiyeleri, bu ay ve geçen ay tahsilat / ödeme, toplam borç, portföydeki çek/senet ve en yakın vade, yaklaşan teslimler (açık satış siparişleri teslim tarihine göre, geçen kırmızı), üretimin hangi aşamada kaç adet beklediği — her kart ilgili ekranı açar"],
    degisen: ["Anasayfadaki Modüller kartları (Tanımlar, Stok, Üretim, Cari, Sipariş) kaldırıldı — üst menünün tekrarıydı",
      "Ödeme & Tahsilat girişi: ödeme şeklinin altında kasa (nakit) ya da banka (havale/EFT, kredi kartı) seçilir, altında cari; form tek satır (tarih, tutar, defter, açıklama) — ödeme şekli alanı kalktı; kredi kartında 'hesaba geçiş (vade)' tarihi, banka hareketi o tarihte; çek/senette çek formu; üstteki kasa/banka/çek özet kartları kalktı",
      "Üretim listesinde kapalı kart tek satır: sipariş no, müşteri, model, renk, adet, durum — bedenler kartı açınca"],
    duzeltilen: [] },
  { surum: "1.645.12", tarih: "11.10.2026",
    eklenen: [],
    degisen: ["Ödeme & Tahsilat tek sayfa sekmesi: Kasa & Banka, Çek & Senet ve Rapor üst şeritte ayrı sekme açmıyor (eski açık sekmeler de tek sekmeye katlanır); menüden ya da sekmeden dönünce en son bakılan ekran açılır; alan şeridindeki tekrar eden 'Ödeme & Tahsilat' yazısı kalktı"],
    duzeltilen: [] },
  { surum: "1.645.11", tarih: "11.10.2026",
    eklenen: [],
    degisen: ["Finans menüsünde Kasa & Banka ve Çek & Senet kalktı — ikisi Ödeme & Tahsilat alanının üstündeki sekmelerden açılıyor; açıkken menüde Ödeme & Tahsilat seçili görünür"],
    duzeltilen: [] },
  { surum: "1.645.10", tarih: "11.10.2026",
    eklenen: ["Ödeme & Tahsilat girişinin üstünde her kasa ve bankanın bakiyesi ile portföydeki çek/senet sayısı ve toplamı — karta dokununca ilgili sekme açılır",
      "Ödeme & Tahsilat › Rapor: tarih aralığı (bugün / hafta / ay / geçen ay / yıl), ödeme şekline göre tahsilat-ödeme-net, kasa/banka giriş-çıkış ve bakiye, vadesi 30 gün içinde dolan çek/senet, kayıt listesi (kullanıcıyla)"],
    degisen: ["Ödeme & Tahsilat tek alan oldu: üstte 'Tahsilat / Ödeme gir · Kasa & Banka · Çek & Senet · Rapor' sekme şeridi; menüde Kasa & Banka ve Çek & Senet, Ödeme & Tahsilat'ın altında",
      "Nakit, havale/EFT ve kredi kartında cari kartı açılmıyor — Kasa & Banka işlemi gibi kısa form (tarih, tutar, kasa/banka kendiliğinden seçili, açıklama); çek ve senette cari kartının formu"],
    duzeltilen: ["Tek cihazla çalışırken yine \"Başka cihazdan güncellendi: Cariler\": buluttan dönen kayıt biçim olarak farklı (boş alanlar, saat yazımı) olduğu için aynı içerik farklı sanılıyordu — karşılaştırma artık yazma biçiminde"] },
  { surum: "1.645.9", tarih: "11.10.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Anasayfa > Son işlemler'de işlemi yapan kullanıcı yalnız fiş ve tahsilat satırlarında yazıyordu: üretim stok hareketleri, işçilik (iş verme / teslim alma) ve sipariş kayıtlarına da artık giriş yapan kullanıcının adı yazılıyor (eski kayıtlar \"—\" kalır — kim yaptığı bilinmiyor)"] },
  { surum: "1.645.8", tarih: "11.10.2026",
    eklenen: ["Finans > Ödeme & Tahsilat: Tahsilat / Ödeme seç, ödeme şekli (Nakit-kasa, Havale/EFT-banka, Kredi Kartı, Çek, Senet), cariyi seç — carinin kartı form dolu açılır (kasa/banka, kur, çek/senet bilgileri cari kartındaki formun aynısı); altta son tahsilat ve ödemeler listesi"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.645.7", tarih: "11.10.2026",
    eklenen: ["Fiş formunda 'Siparişten seç' listesinde her satıra Durum: Planlanacak / Üretilecek / proses adımı / Üretildi — üretimden depoya girdi / Alış siparişi / Geldi (sipariş kartıyla aynı hesap)"],
    degisen: ["'Siparişten seç' listesi sabit yükseklikte kendi içinde kayıyor — siparişler arttıkça fiş formu aşağı uzamıyor",
      "Koli etiketinde sipariş bilgileri: Sipariş No (üretimden kurulan kolide de), belge no, sezon, sipariş ve teslim tarihi"],
    duzeltilen: ["Tek cihazda koli etiketi basınca \"Başka cihazdan güncellendi: Koliler\": yazdırma penceresi açıkken değişiklik yoklaması duruyor, dönüşte kendi kaydımız başka cihaz sanılıyordu — artık buluttaki hâl ekrandakiyle aynıysa tazeleme ve uyarı yok"] },
  { surum: "1.645.6", tarih: "11.10.2026",
    eklenen: ["Stok kartında Renkler ve Bedenler: renk kodu (barkod renk kodu + varsa ton kodu) her rengin yanında; 6'dan çok renkte ad ya da kodla arama"],
    degisen: ["Renk listesi sabit yükseklikte bir çerçevede kendi içinde kayıyor, başlık satırı yapışkan — renkler arttıkça sayfa aşağı uzamıyor"],
    duzeltilen: [] },
  { surum: "1.645.5", tarih: "11.10.2026",
    eklenen: [],
    degisen: ["Reçetede hammadde kartlarının renk sütunları ürünün renk sırasıyla ve sabit genişlikte — kartlar alt alta hizalı; eksik renk sona değil kendi yerine",
      "Üretimde iş verirken \"Verilen hammadde\" teslim alırkenki düzende: çok ölçülü malzeme beden sütunlu tabloda, tek ölçülü olan tam etiketle (renk + boy) satırda; teslim alırken de boy yazılıyor, \"Standart\" yazılmıyor",
      "Hammadde ihtiyacında \"Eksik — sipariş yok\" kırmızı (\"Kısmen siparişte\" turuncu kalır)"],
    duzeltilen: [] },
  { surum: "1.645.4", tarih: "11.10.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Firma penceresi, giriş ekranı ya da Tanımlar veri yüklenince yeniden çizildiğinde kendiliğinden kapanıyor, yazılan kod kayboluyordu (o an basılan \"Bağlan\" boşa gidiyordu)"] },
  { surum: "1.645.3", tarih: "11.10.2026",
    eklenen: [],
    degisen: ["Bekleyen kayıt varken de demoya geçilebilir: kayıt saklanır, firma koduna dönünce gönderilir (gerçek başka firmaya geçiş yine yasak)"],
    duzeltilen: ["Firma penceresinde \"Bağlan\" engellendiğinde hiçbir şey göstermiyordu (tepkisiz görünüyordu)"] },
  { surum: "1.645.2", tarih: "11.10.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Tek cihazla çalışırken \"Başka cihazdan güncellendi\" yanlış uyarısı: yavaş ağda geç biten kendi kaydımız ve ürün/cari/sipariş alt tablolarına yazmamız başka cihaz sanılıyordu",
      "Aynı tabloya yazma sürerken buluttan yeniden okuma ekrandaki yeni hâli eskisiyle değiştirebiliyordu — yazma bitene kadar okunmaz"] },
  { surum: "1.645.1", tarih: "11.10.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Giriş ekranında açılan firma penceresi saydamdı (tema renkleri girişten sonra yükleniyor) — sabit yedek renkler", "Bekleyen kayıt uyarısı pencerede iki kez yazılıyordu"] },
  { surum: "1.645.0", tarih: "11.10.2026",
    eklenen: ["Demo firma: firma kodu ekranında \"Demoyu dene\" (ya da kod: demo) — örnek ürün, reçete, cari ve siparişlerle dolu atölye; buluta bağlanmaz, yalnız o cihazda",
      "Demo şeridi: Sıfırla (örnek veriye dön) · Çık (firma kodu ekranına)"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.644.0", tarih: "11.10.2026",
    eklenen: ["Kurulum sihirbazı: boş firmada Yöneticiye beş adım — firma bilgileri, ölçü şablonu, renkler, proses şablonu, KDV"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.643.0", tarih: "11.10.2026",
    eklenen: ["Firma kodu her cihazda bir kez sorulur — ana firma dahil (kod: nds); firma seçilmeden uygulama açılmaz"],
    degisen: ["Aynı projeye ilk seçim veriyi taşımaz, bekleyen kayıt engellemez; \"Ana firmaya dön\" kalktı"],
    duzeltilen: [] },
  { surum: "1.642.0", tarih: "11.10.2026",
    eklenen: ["Firma kodu: giriş ekranında ve Tanımlar › Bulut Veritabanı'nda \"Firma: … · Değiştir\"; her firma kendi Supabase projesine bağlanır",
      "Müşteriye tek tıklık bağlantı: …/atolye/?firma=KOD",
      "Yeni firma kurulumu: kurulum-betigi.sql + Tanımlar'dan kurulum dosyası indirme (yalnız Yönetici)"],
    degisen: ["Cihazdaki yerel kopya firma başına ayrı; buluta gönderilmemiş kayıt varken firma değiştirilemez"],
    duzeltilen: [] },
  { surum: "1.641.0", tarih: "11.10.2026",
    eklenen: ["rls-yazma.sql: kasa/banka/çek ve fatura yazması ile ürün/cari/sipariş/üretim silmesi sunucuda modül yetkisine bağlı (kullanıcı çalıştırır)",
      "Hareketsizlikte otomatik çıkış: Tanımlar › Kullanıcılar'da saat (kapalı / 1-72 saat) — açık bırakılan sekme için"],
    degisen: ["E-posta SMTP şifresi artık Tanımlar'da değil Supabase sırrında (SMTP_SIFRE); eski kayıt tek düğmeyle silinir"],
    duzeltilen: [] },
  { surum: "1.640.0", tarih: "10.10.2026",
    eklenen: ["rls-rol.sql: kullanıcı listesini yalnız Yönetici değiştirebilir, günlüğü yalnız Yönetici siler (sunucu tarafı; kullanıcı çalıştırır)",
      "Sipariş listesi süzgeç yüzünden boşsa \"Tümünü göster (N)\" düğmesi"],
    degisen: ["Ürün, cari ve sipariş düzenleme formu açıkken kayıt başka yerden değiştiyse Kaydet'te sorulur (üstüne yazmadan önce)",
      "Planlama ve sipariş ihtiyaç ekranındaki tahmini satın alma maliyeti dövizli fiyatları kurla TL'ye çeviriyor"],
    duzeltilen: ["Aynı tarayıcıda iki sekme açıkken jeton yenileme oturumu düşürüyordu (depodaki daha yeni oturum alınır; 429 geçici sayılır)",
      "Wi-Fi bağlanırken açılışta geçici yenileme hatası geçerli oturumu silip şifre sorduruyordu"] },
  { surum: "1.639.0", tarih: "10.10.2026",
    eklenen: ["Tamir işi personelsiz açıldıysa üretim kartında personel seçilip verilebiliyor",
      "Proses / ara proses silerken kullanıldığı reçete ve üretim sayısıyla onay soruluyor",
      "Yedekler rezervasyon, onay, fiş defteri ve modelleri de içeriyor; geri yükleme bunları da döndürüyor"],
    degisen: ["Sesli sipariş düğmesi kaldırıldı (hiç çalışmıyordu; dışarıya veri gönderiyordu)",
      "Cari ekstresi önce fişin gününe, sonra giriş anına göre sıralanıyor",
      "Sipariş formunda pasif cari seçilemiyor; fişte peşin hesap olarak yalnız fişle aynı para birimindeki kasa/bankalar",
      "Gider/gelir kartı toplamı hesabın para birimini kurla TL'ye çeviriyor (Kâr-Zarar ile aynı)",
      "Siparişte Ödenen/Kalan KDV dahil tutarla karşılaştırılıyor",
      "Maliyette kuru girilmemiş döviz fiyatı TL sayılmıyor (uyarı + 0)"],
    duzeltilen: ["Kısmi teslimde hammadde iki kez düşüyordu (verilen + reçete)",
      "Adıma sonradan tamir/kalan ataması gelince teslim geri alma fişleri bulamıyordu (fiş no artık atamada)",
      "Elle açılan üretim numarası silinen üretimin numarasını yeniden veriyordu",
      "Önceki prosese dönen tamir çiftleri o prosesten bir daha verilemiyordu; hurda çıkan üretim hiç tamamlanmıyordu",
      "Hurda telafi üretimi adımları ara proses/hammaddesiz proses olmadan kuruyordu",
      "Açılış fişi \"Standart\"/boş renk farkında stoğu ikiye katlıyordu",
      "Tazelemede görseller ekrandan düşüyor, sonraki düzenleme buluttaki görseli siliyordu",
      "Fiş/teslim yazımı defter yazımını beklerken gelen değişikliği eziyordu; kasa ekranı cari listesini eziyordu",
      "Üretim silmede alış rezervasyonu payı iade edilmiyordu; silme reddedilse de çöpe kopya atılıyordu",
      "Stok hareketi zamanı gece 00:00-03:00 arasında bir gün kayıyordu",
      "Rezervasyon/sevkiyat/geri alma \"Standart\"/boş renk-bedeni ayrı varyant sayıyordu",
      "Ekstrede Resmi fişte aynı kalemli iki satır tek sayılıyordu",
      "Sipariş formunda kutu rengi sonraki ürüne taşınıyor, art arda iki renksiz üründe miktar kutuları açılmıyor, silinen beden başka rengin ölçüsüyle geri ekleniyordu",
      "Fiyat listesinde süzgeç dışındaki düzenlemeler kaydedilmeden siliniyordu; satır renk kutusunda yarım yazım ilk eşleşen renge atlıyordu",
      "Beden/renk adı değişince teslim sonuçları, rezervasyonlar, koliler ve harici barkodlar eski adda kalıyordu",
      "Modelhanede numune kararı aşama değişince siliniyordu; numune üretimi açılınca model aşaması buluta gitmiyordu",
      "Yeniden dene çöp/onay/rezervasyon/model/çek görseli tablolarını göndermiyordu",
      "Barkodla Atölye'de miktar kutusuna yazılamıyordu; teslim fişi HTML'inde kaçış yoktu",
      "Toast üst menünün/şeridin arkasında kalıyordu; sekme şeridi etkin sekmeyi göstermiyordu; sipariş sağ tık menüsü Escape ile kapanmıyordu",
      "Tanımlar › Ürün telefonda yatay taşıyordu; Depo Okut fotoğraftan bulmada model rengi kod kuramıyordu"] },
  { surum: "1.638.0", tarih: "10.10.2026",
    eklenen: ["Sipariş sağ tık menüsünde GİT bölümü: cari kartı, siparişin fişleri, bağlı alış siparişleri ve üretimler (alış siparişinde kaynak satış)",
      "Sipariş kartında bir stoğun üzerine sağ tıklayınca: Stok kartına git, Renk / beden ekle, Reçete, Fiyatlandırma",
      "Cari kartına git artık doğrudan o kartı açıyor (sipariş, fiş ve ürün kartındaki bağlantılar)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.637.0", tarih: "10.10.2026",
    eklenen: ["Sağ tık menüsü kartın her yerinde açılıyor (ürün, cari, üretim, sipariş kartı) — yazı kutularında tarayıcının kopyala/yapıştır menüsü kalır",
      "Sipariş sağ tık menüsünde Notlar"],
    degisen: ["Sipariş listesinde açılan kartın mor şeridi kalktı — belge, sezon ve durum zaten üstteki özet satırında",
      "Reçetede stok değiştirilince renk ve boy eşleşmeleri yeni stoğa göre sıfırdan kuruluyor (Reçeteye Ekle ile aynı kural)"],
    duzeltilen: [] },
  { surum: "1.636.0", tarih: "10.10.2026",
    eklenen: ["Müşteri rengi ve logosu: cari kartı Bilgiler'de renk (seçilmezse otomatik) ve logo; sipariş listesinde müşteri etiketi o renkte, logo adın solunda",
      "Reçetede stok değiştirme (⇄): kartın hammaddesi başka stokla değiştirilir, miktarlar ve eşleşmeler kalır",
      "Geniş reçete matrisinde ◀ ▶ kaydırma düğmeleri ve kalın kaydırma çubuğu; Pozisyon sütunu solda sabit",
      "Sağ tık (tablette uzun basma) menüsü her ekranda: cari kartı (Ekstre, Pasife al, Sil), ürün kartı (sekmelere geçiş, Pasife al, Sil), fiş (cariye/kayda git, fatura, sil — kilitler pasif), üretim kartı (Barkod, İş emri, Sil), kasa/banka hareketi (Düzenle, Sil), çek (Yazdır, Son işlemi geri al, Sil); bu düğmeler ekrandan kaldırıldı",
      "Sipariş kartında ve listesinde SAĞ TIK (tablette uzun basma) işlemler menüsü: Düzenle, Tahsilat/Ödeme, Yazdır, PDF, WhatsApp, E-posta, İptal et / Sil — bu düğmeler şeritten kaldırıldı",
      "Özel kod alanları renkler gibi birden çok tipe bağlanabiliyor: Tanımlar'da her alan tek satır, tip rozetlerine dokunarak ekle/çıkar (hiç tip yoksa Genel)",
      "\"Aynı adlıları birleştir\": tip başına açılmış ikiz alanlar (ör. üç Taban) tek alanda toplanır, ürünlere girilmiş değerler taşınır"],
    degisen: ["Aynı adla yeni özel kod alanı eklenince (Tanımlar ya da ürün kartı \"Mevcut alanlardan seç\") yeni alan açılmıyor, tip mevcut alana ekleniyor",
      "Tanımlar > Yayın (\"GitHub'a yayınla\") bölümü kaldırıldı — yeni sürümler artık doğrudan yayınlanıyor ve uygulama kendiliğinden geçiyor; bu cihazda kayıtlı GitHub anahtarı açılışta silinir"],
    duzeltilen: ["Reçete renk eşleştirmesinde renk listesi Boyut ayarı büyükken sağ alta kayıyordu; artık kutunun hemen altında açılıyor"] },
  { surum: "1.635.1", tarih: "10.10.2026",
    eklenen: [], degisen: [],
    duzeltilen: ["Tanımlar > Depolama Durumu \"stok % dolu\" rozeti ürün görsellerini de sayıyordu; görseller v1.548'den beri ayrı kayıtta, rozet artık gerçekte yazılan görselsiz stok kaydının doluluğunu gösteriyor"] },
  { surum: "1.635.0", tarih: "10.10.2026",
    eklenen: [],
    degisen: ["Firma logosu yüklenirken küçültülerek kaydediliyor (uzun kenar 400 px); daha önce yüklenmiş büyük logo bir kez kendiliğinden küçültülür — Tanımlar kaydı ~530 KB'tan küçülür, bulut indirme kotası daha az harcanır"],
    duzeltilen: ["Tanımlar > Depolama Durumu bu uygulamanın kendi kayıtlarını (firma görünümü, oturum, bekleyen yazma…) \"başka uygulama\" diye gösteriyordu"] },
  { surum: "1.634.1", tarih: "10.10.2026",
    eklenen: ["Arama kutularında × ile hızlı temizleme: Fişler, Cari, Cari Raporları, Sipariş, Üretim, Hammadde İhtiyacı, Görevler, Tanımlar"],
    degisen: [], duzeltilen: [] },
  { surum: "1.634.0", tarih: "10.10.2026",
    eklenen: ["Reçete onayı: ürün kartı > Reçete sekmesinde \"Reçeteyi onayla\" — yalnız reçete tamsa (her renk ve beden kapsanmış, miktarlar girilmiş, kırmızı renk eşleşmesi kalmamış) onaylanır; eksikler listelenir"],
    degisen: ["Mamul üretimi yalnız onaylı reçeteyle açılır (Üretim > yeni üretim ve Tedarik Planlama); reçete onaydan sonra değişirse onay kendiliğinden düşer, yeniden onay gerekir. Açılmış üretimler etkilenmez"],
    duzeltilen: [] },
  { surum: "1.633.0", tarih: "10.10.2026",
    eklenen: ["Fişler listesi 100'er fiş gösteriyor; altta \"Daha fazla göster\" (arama ve süzgeçler yine bütün fişlerde)"],
    degisen: ["Hız: veri büyüdükçe yavaşlayan menü açılışları ve modül geçişleri hızlandı — gizli modüller artık her tıklamada yeniden çizilmiyor, üst menü yalnız boyutu değişince ölçülüyor, tarih/sayı biçimleme ve son işlemler akışı önbellekte"],
    duzeltilen: ["Cari ekranında her kart bütün carilerin çek geçmişini tarıyordu; artık yalnız çek formu açıkken"] },
  { surum: "1.632.1", tarih: "10.10.2026",
    eklenen: [],
    degisen: ["Planlama > Hammadde İhtiyacı'nda renk satırları ve malzeme kartları da durum renginde (stokta var yeşil, siparişte mavi, eksik turuncu); kartta durum rozeti"],
    duzeltilen: [] },
  { surum: "1.632.0", tarih: "10.10.2026",
    eklenen: ["Hammadde durum renk standardı ve açıklaması (lejant): stokta var yeşil, tamamı siparişte (yolda) mavi, kısmen siparişte turuncu + kamyon, eksik turuncu"],
    degisen: ["Sipariş kartında Hammadde İhtiyacı hücreleri Planlama ile aynı mantıkla renkli; alış siparişiyle yolda olan miktar da hesaba katılıyor ve ipucunda yazıyor",
      "Tek ölçülü hammadde satırları (deri, astar…) da durum rengini alıyor"],
    duzeltilen: [] },
  { surum: "1.631.0", tarih: "10.10.2026",
    eklenen: [],
    degisen: ["Sipariş formunda satırdaki renk değiştirme açılır liste yerine aramalı ve resimli kutu (Kalem Ekle'deki renk kutusunun aynısı)",
      "Sipariş formunda satırdaki ürün (model) değiştirme de yazarak süzülen aramalı kutu (ad, stok no, özel kodlar)"],
    duzeltilen: [] },
  { surum: "1.630.0", tarih: "10.10.2026",
    eklenen: ["Sipariş kartının en altında tek SİPARİŞ TOPLAMI şeridi: model ve kalem sayısı, toplam adet, toplam tutar"],
    degisen: ["Sipariş kartında ürün başına Toplam satırı kalktı (yalnız çok renkli üründe çıkıyordu, tablolar tutarsız görünüyordu)"],
    duzeltilen: [] },
  { surum: "1.629.0", tarih: "10.10.2026",
    eklenen: ["Raporlarda başlıklar sabit: liste kendi kutusunda aşağı kayar, başlık ve arama satırı üstte, toplam satırı altta kalır",
      "Matris görünümünde sayı sütunlarında da başlık araması (Teslim Edilen, Kalan, tutarlar: >0, 5-10…) ve bütün arama kutularında değer önerisi"],
    degisen: [],
    duzeltilen: ["Matris raporunda resim sütunu varken başlık altı arama kutuları bir sütun kayıyordu"] },
  { surum: "1.628.0", tarih: "10.10.2026",
    eklenen: [],
    degisen: ["Sipariş kartında tablo başlıkları açık renkli: satışta açık mavi, alışta açık kahve zemin",
      "Sipariş kartında resim tablonun solunda ayrı kutuda; başlık ve renk satırlarının yüksekliği her üründe aynı"],
    duzeltilen: ["Sipariş kartı tablosu tablette sağa taşıyordu (Tutar/Durum kesiliyordu); sütun genişlikleri artık ekranın yüzdesi, hiza korunuyor"] },
  { surum: "1.627.0", tarih: "09.10.2026",
    eklenen: [],
    degisen: ["Sipariş kartında ürün tabloları sabit sütunlu: resim her üründe aynı yerde (sol üstte), renk sütunu sabit genişlikte (uzun ad alt satıra sarar), Adet / Birim / Tutar / Durum alt alta ürünlerde aynı hizada"],
    duzeltilen: [] },
  { surum: "1.626.0", tarih: "09.10.2026",
    eklenen: [],
    degisen: ["Kalan Kaydet düğmeleri de üstteki mor şeritte: yeni asorti, bağımsız stok giriş/çıkış, fiyat listesi (kaydet ve farklı kaydet), ürün kartında fiyat grubu, elle kur, rapor ayarları, yeni koli, görsel değiştirme, kasa/banka hesap ve hareket düzenleme, ekran düzeni"],
    duzeltilen: [] },
  { surum: "1.625.0", tarih: "09.10.2026",
    eklenen: [],
    degisen: ["Kaydet ve Vazgeç düğmeleri formların üstündeki mor şeritte: sipariş (yeni ve düzenleme, kaydırınca üstte kalır), alış/satış fişi, yeni cari, yeni stok kartı, cari hareketi, yeni kasa/banka, çek/senet, siparişte tahsilat"],
    duzeltilen: [] },
  { surum: "1.624.1", tarih: "09.10.2026",
    eklenen: ["Sipariş listesinde Belge No (yazarak) ve Sezon (seçerek) süzgeci; liste satırında belge no ve sezon rozeti"],
    degisen: ["Sipariş kartı İşlemler menüsünde tek Tahsilat satırı: kartın içindeki formu açar; çek/senet için cari kartına geçiş formun içinde"],
    duzeltilen: [] },
  { surum: "1.624.0", tarih: "09.10.2026",
    eklenen: ["Sipariş formunda Belge No ve Sezon alanları (sezon önceki siparişlerden önerilir); sipariş kartının mor şeridinde, tam ekran başlığında ve sipariş çıktısında görünür, aramada bulunur"],
    degisen: [],
    duzeltilen: ["Sipariş satırına yazılan not, Enter ya da + basılmadan kaydedilince kayboluyordu; artık kutudan çıkınca not eklenir"] },
  { surum: "1.623.0", tarih: "09.10.2026",
    eklenen: ["Cari kartında Bilgiler sekmesi: adres, vergi no/dairesi, TC kimlik, il/ilçe/ülke, e-fatura, fiyat grubu (personelde fotoğraf, barkod kodu, prosesler)"],
    degisen: ["Cari kartında telefon, WhatsApp ve e-posta düzenlemede mor şeridin içinde; kalem Bilgiler sekmesini de açar",
      "Sipariş kartında notlu renk satırı sarı ve \"N not\" rozetli; satıra tıklayınca notlar altında açılır, tekrar tıklayınca kapanır"],
    duzeltilen: [] },
  { surum: "1.622.0", tarih: "09.10.2026",
    eklenen: ["Fiş (alış/satış), kasa-banka hareketi ve çek formlarında cari seçimi aramalı: ünvan, kod ya da telefonla süzülür"],
    degisen: [],
    duzeltilen: ["Sipariş formu başlığı telefonda sağa taşıyordu (Müşteri Sipariş Kodu kesiliyordu); alanlar artık sığmayınca alt satıra iniyor"] },
  { surum: "1.621.0", tarih: "09.10.2026",
    eklenen: ["Sipariş kartının mor şeridinde sarı \"Notlar (n)\" düğmesi: tıklayınca siparişin genel notu ve model/renk notları (proses etiketiyle) açılır pencerede. Sipariş listesinde notlu siparişte sarı \"n not\" rozeti",
      "Sipariş girişinde (yeni ve düzenleme) kalem tablosunun üstünde \"Notlar (n)\" paneli: genel sipariş notu ve her model/renk için proses etiketli not ekleme/silme — sipariş kaydedilmeden önce"],
    degisen: [], duzeltilen: [] },
  { surum: "1.620.0", tarih: "09.10.2026",
    eklenen: [],
    degisen: ["Sipariş formunda müşteri/tedarikçi seçimi açılır liste yerine aramalı kutu: ünvan, cari kodu ya da telefonla yazdıkça süzülür, ok tuşları + Enter ile ya da dokunarak seçilir; listede cari kodu ve ülkesi görünür"],
    duzeltilen: [] },
  { surum: "1.619.0", tarih: "09.10.2026",
    eklenen: ["Cari ekranında \"Raporlar\" sekmesi: bütün cariler için bakiye (alacağımız / borcumuz), açık sipariş, kalan adet ve tutar, son tahsilat/ödeme ve sağlık durumu (İyi / Takip / Riskli, riskliler önce). Cariye dokununca rapor kartı: o anki bakiye, sipariş-teslim-kalan sayıları, siparişe bağlı tahsilat, durumun nedenleri, sipariş tablosu (gecikenler işaretli); Yazdır / PDF / WhatsApp / E-posta",
      "Fişler ekranında tip çiplerine ve satır etiketlerine simge (Satış, Alış, Tahsilat, Ödeme, Üretim, İşçilik, Maaş…)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.618.0", tarih: "09.10.2026",
    eklenen: ["Para hareketlerine simge: Tahsilat (içeri ok), Ödeme (dışarı ok), Virman (iki yönlü ok), Serbest kayıt (kalem); Alış/Satış fişi düğmelerinde kutu/kamyon. Kasa & Banka işlem düğmeleri ve satır rozetleri, cari kartı düğmeleri, sipariş kartındaki Tahsilat Gir, İşlemler menüsü ve tahsilat listesi"],
    degisen: [], duzeltilen: [] },
  { surum: "1.617.0", tarih: "09.10.2026",
    eklenen: [],
    degisen: ["Sipariş çıktısında (Yazdır / PDF / WhatsApp / E-posta) tahsilatlar sipariş toplamından düşülerek gösterilir: Sipariş toplamı, her tahsilat eksi satır (tarih, fiş no, kasa), en altta büyük ve sarı zeminli KALAN BAKİYE"],
    duzeltilen: [] },
  { surum: "1.616.0", tarih: "08.10.2026",
    eklenen: [], degisen: [],
    duzeltilen: ["PDF'te (sipariş, ekstre, fiş — PDF / WhatsApp / E-posta) yazılar iç içe geçiyordu (\"New Diamond\" → \"NewDiamond\", sipariş no harfleri üst üste). Sebep uygulamanın Boyut ayarıydı; PDF artık ondan ayrı bir belgede, sabit yazı stiliyle çiziliyor"] },
  { surum: "1.615.0", tarih: "08.10.2026",
    eklenen: ["Sipariş kartının mor şeridinde \"İşlemler\" menüsü (şeride sağ tıklayınca da açılır): Tahsilat (alışta Ödeme) carinin tahsilat ekranını bu siparişin numarası ve kalan tutarıyla açar; \"bu kartta\" seçeneği formu kartın içinde açar",
      "Sipariş çıktısında (Yazdır / PDF / WhatsApp / E-posta) siparişe bağlı tahsilatlar: tarih, fiş no, kasa/banka, tutar; altta Ödenen ve Kalan"],
    degisen: ["Sipariş formunda barkod okutunca eklenen satır 2,5 sn sarı zeminle vurgulanır, okutulan ölçüler kalın yeşil çerçeveli; satır görünür alana kaydırılır"],
    duzeltilen: [] },
  { surum: "1.614.0", tarih: "08.10.2026",
    eklenen: ["Barkod okutunca ses: başarıda iki kısa yüksek ton, hatada alçak uzun ton (sipariş formu ve depo sevkiyatı)"],
    degisen: ["Kamerayla okuma daha hassas: kod art arda iki karede aynı okununca kabul edilir (yanlış okuma eklenmez), daha yüksek çözünürlük ve sürekli odak. Okumadan sonra 1,8 sn bekler — ekranda yeşil \"Okundu ✓\" ve geri sayım; aynı etiket 4 sn içinde tekrar sayılmaz"],
    duzeltilen: ["Sipariş formunda \"×\" ile silinen ölçü bir daha eklenemiyordu (hücre \"—\" kalıyordu, son kalemi silinen ölçünün sütunu da kayboluyordu). Artık ürünün bütün ölçüleri sütunda, sıralı; boş hücreye miktar yazılınca o ölçü satırın fiyatı, para birimi, KDV'si ve notlarıyla geri eklenir",
      "Yeni sipariş açılınca önceki siparişte okutulan barkodun sonucu (\"27454 … eklendi\") ekranda kalıyordu — temizlenir"] },
  { surum: "1.613.0", tarih: "08.10.2026",
    eklenen: ["Sipariş kartında o siparişe bağlı tahsilatlar/ödemeler listelenir: tarih, fiş no (tıklayınca fişe gider), tutar, kasa/banka"],
    degisen: ["Sipariş kartındaki \"Tahsilat Gir / Ödeme Gir\" artık formu kartın içinde açıyor: tarih, tutar, defter, ödeme şekli, kasa/banka (farklı para birimindeyse hesaba işlenecek tutar ve kur), açıklama. Kayıt cari ekstresine ve kasaya aynı anda düşer, siparişe bağlı kalır. Çek/senet için \"cari kartında aç\" bağlantısı"],
    duzeltilen: [] },
  { surum: "1.612.0", tarih: "08.10.2026",
    eklenen: ["Sipariş kartında \"Tahsilat Gir\" (satış) / \"Ödeme Gir\" (alış) düğmesi: carinin kartı açılır, tahsilat formu sipariş tutarı, para birimi ve sipariş numarasıyla dolu gelir; kaydedilen hareket siparişe bağlanır ve sipariş kartında \"Ödenen / Kalan\" görünür",
      "Cari kartında ve yeni cari formunda Ülke alanı (e-faturada alıcı ülkesi buradan gider, boşsa Türkiye)"],
    degisen: ["Sipariş listesinde her sipariş belirgin ama yumuşak bir çerçevede (satırlar birbirine karışmıyor)"], duzeltilen: [] },
  { surum: "1.611.0", tarih: "07.10.2026",
    eklenen: ["Başka cihazın yaptığı işlem anında görünür: sekme açıkken 8 saniyede bir buluttaki değişiklik sayacı okunur, sayacı artan tablo (kendi yazmamız değilse ve bekleyen kaydı yoksa) buluttan yeniden çekilip ekrana işlenir, \"Başka cihazdan güncellendi: …\" notu çıkar. Supabase'de degisiklik-sayaci.sql bir kez çalıştırılmalı; çalıştırılmadıysa uygulama eskisi gibi çalışır"],
    degisen: [], duzeltilen: [] },
  { surum: "1.610.0", tarih: "07.10.2026",
    eklenen: [], degisen: ["Katalog: ürün detayı sayfayı kaydırmadan ızgaranın üstüne açılan pencerede; dışına tıklamak ya da Kapat düğmesi kapatır"], duzeltilen: [] },
  { surum: "1.609.0", tarih: "07.10.2026",
    eklenen: [], degisen: ["Katalog: tıklanan ürünün detayı artık ızgaranın üstünde tek yerde açılır ve sayfa oraya kayar (eskiden kartın altındaki satırda)"],
    duzeltilen: ["Açılışta \"Buluta yazılamadı: muhasebe\" (401 / 42501): oturum jetonu yenilenirken geçici ağ hatası (uykudan dönen bilgisayar, bağlanmakta olan Wi-Fi) oturumu düşürüyor, o anki yazma girişsiz gidiyordu — geçici hatada oturum korunur, yalnız Supabase'in açıkça reddettiği yenileme oturumu düşürür; kayıtlı oturum ayrıca ilk bulut isteğinde okunur"] },
  { surum: "1.608.0", tarih: "06.10.2026",
    eklenen: ["Mobil görünüm: Mamul Stok ve Fiyat Listesi ekranları mobil listede — ☰ menüde görünür, Tanımlar › Mobil Görünüm'den alt çubuğa alınabilir"],
    degisen: [], duzeltilen: [] },
  { surum: "1.607.0", tarih: "06.10.2026",
    eklenen: ["Fiyat Listesi: her satırda fiyatın son değiştirilme tarihi (fiyat geçmişinden; bilinmiyorsa —)"], degisen: [],
    duzeltilen: ["Fiyat Listesi: ürün resmi kapak resmini öne alıyordu, katalog ilk renk resmini — renk resmi yenilenince listede eski fotoğraf kalıyordu; kural katalogla aynı (ilk renk resmi, yoksa kapak)"] },
  { surum: "1.606.0", tarih: "06.10.2026",
    eklenen: [], degisen: [],
    duzeltilen: ["Çoklu cihaz: iki ürüne aynı stok no düşünce bulut bütün stok kayıtlarını reddediyordu (409 urunler_stok_no_tekil, \"Yeniden dene\" sayacı büyüyordu) — yerelde çakışan numara en eski ürün korunarak onarılır; bulut hatasında buluttaki numaralar okunup çakışan ürüne yeni numara verilir ve gönderim yinelenir. Etiket basıldıysa yeniden basılmalı (uyarı çıkar)"] },
  { surum: "1.605.0", tarih: "06.10.2026",
    eklenen: [],
    degisen: ["Reçete: \"Hammaddesiz proses ekle\" satırı aday proses kalmayınca da görünür (nedeni ve çözümü yazar)"],
    duzeltilen: ["Reçete: renksiz hammadde (Takviye Bezi, Jut) yeni mamul renginde turuncu \"eşleştir…\" soruyordu — kart açılınca kendiliğinden Standart ile dolar; ürün kartından model rengi eklerken de (kaynak renk seçilmese bile) otomatik eşleşme kuralları çalışır"] },
  { surum: "1.604.0", tarih: "06.10.2026",
    eklenen: ["Stok kartına fotoğraf yüklenince sağ üst köşeye firma logosu, altına stok adı ve (renk resmiyse) renk basılır — kapak ve renk resimleri, stok formu ve ürün kartı; Tanımlar › Firma Bilgileri \"Stok resmine logo + ad damgası\" tikiyle kapatılır"],
    degisen: [], duzeltilen: [] },
  { surum: "1.603.0", tarih: "06.10.2026",
    eklenen: ["Yeni stok kartı kaydedilince (Stok formu, hızlı hammadde, modelden koleksiyon) barkodlar kendiliğinden kurulur: stok no ve eksik renk/ölçü kodları atanır — Barkodlar sekmesinde \"Barkodları oluştur\"a ya da Paketleme'ye gerek yok"],
    degisen: ["Barkod etiketlerinde (ürün, beden, asorti) stok adı büyük punto"], duzeltilen: [] },
  { surum: "1.602.0", tarih: "06.10.2026",
    eklenen: [], degisen: [],
    duzeltilen: ["Ürün kartı › Barkodlar: model renkli (kombinasyon, örn. \"1031 - Kırmızı Deri/Gümüş\") mamulde her satır \"barkod kurulamıyor\" çıkıyordu — kombinasyon kodu artık renk kodu olarak okunur; sipariş formunda bu barkodlar çözülür", "Buluta yazma: aynı pakete düşen satırlardan bazıları şema dışı alan (ek) taşıyınca Supabase isteği reddediyordu (400 PGRST102 \"All object keys must match\") ve \"Yeniden dene\" her seferinde sayacı artırıyordu — paketteki alan kümeleri eşitlenir, eksikler null"] },
  { surum: "1.601.0", tarih: "06.10.2026",
    eklenen: [], degisen: [],
    duzeltilen: ["Barkod / koli / kutu etiketi: yazıcı kâğıdı 40 mm'den uzun tanımlıysa içerik üst yarıda kalıyordu — etiket gerçek sayfayı doldurur, barkod ortada"] },
  { surum: "1.600.0", tarih: "06.10.2026",
    eklenen: ["Fiyat Listesi: grubun para birimiyle farklı kayıtlı fiyat varsa turuncu şerit — \"Birimi … yap (rakam aynı)\" ya da \"Kurla … çevir\"", "Fiyat Listesi: fiyat kutusunun yanındaki birim artık seçim kutusu — tek ürünün birimi satırdan değiştirilir"],
    degisen: ["Tanımlar › Fiyat Grupları: grubun birimi değişince kayıtlı fiyatların eski birimde kaldığını ve nereden değişeceğini söyleyen uyarı"],
    duzeltilen: [] },
  { surum: "1.599.0", tarih: "06.10.2026",
    eklenen: [], degisen: [],
    duzeltilen: ["Reçete: bedensiz hammadde kartlarının (tüm bedenler) başlık miktar kutusu v1.598.0 vurgusunu almıyordu — kutuda ikinci bir stil özniteliği birincisini eziyordu"] },
  { surum: "1.598.0", tarih: "06.10.2026",
    eklenen: [],
    degisen: ["Reçete: bütün miktar kutuları ve birim etiketleri sarı zeminli, koyu kenarlıklı ve kalın — renk seçici ve tarihlerin arasında miktar bir bakışta seçiliyor"],
    duzeltilen: [] },
  { surum: "1.597.0", tarih: "05.10.2026",
    eklenen: ["Fiyat gruplarına kâr marjı (%): Tanımlar › Fiyat Grupları ve Maliyet'teki grup satırından girilir; grubun önerilen fiyatı tam maliyet ÷ (1 − marj)", "Maliyet › Fiyat grupları: kayıtlı grup fiyatı kutuya rakam yazarak düzenlenir"],
    degisen: ["Reçetede renksiz ve bedensiz (Standart) hammadde kartında pozisyon/renk tablosu çizilmiyor — tek satır not"],
    duzeltilen: [] },
  { surum: "1.596.0", tarih: "05.10.2026",
    eklenen: ["Stok / Mamul Stok arama kutusunda × ile hızlı temizleme", "Ürün kartı › Özel Kodlar › Alan Ekle: başka tiplerde tanımlı alanlardan seçerek ekleme (listede yoksa yeni ad yazılır)"],
    degisen: [], duzeltilen: ["Stok ve Mamul Stok aynı arama metnini paylaşıyordu (birinde yazılan öbüründe kalıyordu); artık her ekranın araması ayrı"] },
  { surum: "1.595.0", tarih: "05.10.2026",
    eklenen: ["Maliyet dökümünde \"Proses\" sütunu", "Maliyet sekmesinde renk ve beden seçici: maliyet hangi mamul renk ve beden için hesaplanıyor görünür ve değiştirilebilir (varsayılan: reçetesi olan ilk renk, orta beden)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.594.0", tarih: "05.10.2026",
    eklenen: ["Maliyet dökümünde kart fiyatı okunan hammaddenin o rengi için SATIŞ fiyatı girilmişse uyarı + \"alışa kopyala\" bağlantısı"],
    degisen: ["Hammadde (mamul olmayan) kartında Fiyatlandırma sekmesi ALIŞ fiyatlarıyla açılıyor; mamulde satışla"],
    duzeltilen: [] },
  { surum: "1.593.0", tarih: "05.10.2026",
    eklenen: ["Reçete: \"N. Renk\" pozisyon etiketine dokununca pozisyon değiştirilebiliyor (renk kombinasyondan yeniden çözülür)", "Reçete: aynı prosesteki hammadde kartları yukarı/aşağı taşınabiliyor", "Reçete: \"Hammaddesiz proses ekle\" — yalnız işçiliği olan proses (Dikim, Kalite…) reçetede grup olur, üretimde adım olur", "Reçete: geçmişten hatırlanan (kırmızı) renk hücresinin yanında ✓ — doğruysa tek dokunuşla onaylanır, yeşil ✓ kalır"],
    degisen: [], duzeltilen: [] },
  { surum: "1.592.0", tarih: "05.10.2026",
    eklenen: [],
    degisen: ["Reçete gerçekleşme ölçümleri üretim numarasıyla tek tek saklanıyor; Maliyet'teki sapma tablosu yalnız var olan üretimlerden kuruluyor"],
    duzeltilen: ["Üretim silinince eski ölçümleri sapma tablosunda kalıyordu (\"4 ölçüm ort.\"); silinen üretimin ölçümleri mamulden düşüyor, eski toplu kayıt mamulün üretimi kalmadıysa gösterilmiyor"] },
  { surum: "1.591.0", tarih: "05.10.2026",
    eklenen: ["Hammadde kartı › Fiyatlandırma: Maliyet ekranından girilen renk fiyatında \"maliyetten\" rozeti (hangi mamulden, ne zaman) + fiyat geçmişinde satır"],
    degisen: [],
    duzeltilen: ["Mamul › Maliyet'te bir rengin hammadde birim fiyatı değiştirilince aynı stoğun öbür renkleri de değişiyordu (kart fiyatına yazılıyordu); artık yalnız o rengin (ya da boyun) alış kuralına yazılıyor"] },
  { surum: "1.590.0", tarih: "05.10.2026",
    eklenen: ["Depo › Fiyat Listesi: seçili fiyat kaynağı için \"☆ Katalogda göster\" düğmesi ve üstte katalog listesi (en fazla 3, × ile kaldır)"],
    degisen: ["Katalogda görünen fiyatlar artık bulutta (Tanımlar) tutuluyor — her cihaz aynı fiyatları gösterir; katalogdaki cihaza özel seçim çipleri kalktı, yalnız liste görünüyor"],
    duzeltilen: [] },
  { surum: "1.589.0", tarih: "04.10.2026",
    eklenen: ["Fişler: maaş tahakkuk fişleri (MAAS-…) \"Diğer\" yerine kendi \"Maaş\" çipinde"],
    degisen: ["Üst şeritteki açık sayfa ve kayıt sekmeleri modül ikonu ve modül rengiyle (etkin sekmede renkli üst çizgi ve yazı)"],
    duzeltilen: ["Gelir / Gider sekmesi şeritte \"gelirgider\" diye görünüyordu"] },
  { surum: "1.588.0", tarih: "04.10.2026",
    eklenen: [],
    degisen: ["Tanımlar: bütün ana başlıklar (Firma, Renkler, Bedenler, Birimler, Asortiler, Bölümler, Fiyat Grupları, Özel Kodlar, Model Rengi, Prosesler, Ara Prosesler, Reçete şablonları, Kullanıcılar, Boyut, Ekran Düzeni, Mobil Görünüm, Yedekleme) dokununca açılıp kapanıyor; kapalı başlar, açık bıraktıklarınız bu cihazda hatırlanır"],
    duzeltilen: [] },
  { surum: "1.587.0", tarih: "04.10.2026",
    eklenen: ["Her atölye içi bölüm için \"<Bölüm> işçiliği\" gider kartı (Finans › Gelir / Gider): personel maaş tahakkukları bu kartın hareketi, Kâr/Zarar'da Giderler altında o kart olarak görünür"],
    degisen: ["Kâr / Zarar sekmesi Kasa & Banka'dan Finans › Gelir / Gider ekranına taşındı (üçüncü sekme)", "Bölüm maaşı artık \"Üretim işçiliği\" satırında değil, bölümün gider kartında sayılıyor"],
    duzeltilen: [] },
  { surum: "1.586.0", tarih: "04.10.2026",
    eklenen: ["Finans › Kâr/Zarar › Atölye içi bölümler: bölüm satırına dokununca döküm — aylık tablo (adet, tahakkuk, maaş, verim %, çift başı gerçek maliyet, kâr/zarar), seçili dönemin girişleri (tarih, üretim no, model/renk, personel, adet × ücret) ve personel bazında adet/tahakkuk"],
    degisen: [], duzeltilen: [] },
  { surum: "1.585.0", tarih: "04.10.2026",
    eklenen: ["Tanımlar › Üretim › 'Atölye içi bölümler' (ör. Kesimhane): bağlı prosesler, personel ve aylık maaş", "Bölüme bağlı prosesin teslimi personel carisine yazılmıyor; üretim kaydına bölüm tahakkuku (adet × ücret) işleniyor — ürün maliyeti değişmez", "Her ay başı bölüm personeline 'Maaş' alacağı kendiliğinden tahakkuk ediyor (MAAS-YYYY-MM fişi); kasadan ödeme kapatır", "Finans › Kâr-Zarar'da 'Atölye içi bölümler': dönem tahakkuku − maaş = bölüm kâr/zararı; şirket işçiliğine maaşlar sayılıyor"],
    degisen: [], duzeltilen: [] },
  { surum: "1.584.0", tarih: "04.10.2026",
    eklenen: ["Katalogda 'Katalog fiyatları' seçimi: genel satış/alış ya da fiyat grupları (Toptan, Perakende…) arasından en fazla 3 fiyat kartta ve detayda gösterilir; seçim cihaza özel. Cariye özel fiyatlar katalogda gösterilmez; müşteri görünümünde alış fiyatları gizli"],
    degisen: [], duzeltilen: [] },
  { surum: "1.583.0", tarih: "04.10.2026", eklenen: [],
    degisen: ["Kâr satış fiyatından hesaplanıyor (marj): fiyat = maliyet ÷ (1 − kâr%). 1000 TL maliyet, %30 kâr → 1.428,57 TL (eskiden 1.300). Ürün kartı maliyet özeti, maliyet çıktısı ve fiyat listesinde maliyete 'Kâr ekle %'"],
    duzeltilen: [] },
  { surum: "1.582.0", tarih: "04.10.2026", eklenen: [],
    degisen: ["Maliyet özetinde ve maliyet/reçete çıktısında işçilik satırları proses sırasıyla (ürüne özel sıra, yoksa Tanımlar'daki sıra); her ara proses kendi ana prosesinin hemen altında"],
    duzeltilen: [] },
  { surum: "1.581.0", tarih: "04.10.2026", eklenen: ["Maliyet dökümünde hammadde birim fiyatının yanında para birimi seçicisi (₺ / $ / €): fiyat kuraldan geliyorsa kuralın, karttan geliyorsa kartın alış birimi değişir; rakam aynı kalır"],
    degisen: [], duzeltilen: [] },
  { surum: "1.580.0", tarih: "04.10.2026", eklenen: [],
    degisen: ["Fiyat listesinde aynı adlı özel kod alanları (farklı kapsamlarda açılmış üç 'Taban', iki 'Kalıp') tek süzgeç kutusu ve Excel'de tek sütun; değerler hepsinden toplanır, boş bırakılınca süzmez"],
    duzeltilen: [] },
  { surum: "1.579.0", tarih: "04.10.2026",
    eklenen: ["Stok kartında renk, beden ya da boyut eklenince Tanımlar'da yoksa kendiliğinden tanımlanıyor; renk/ölçü kodu ve ürünün stok no'su otomatik atanıyor — barkod kendiliğinden kuruluyor", "Barkodlar sekmesinde kodu eksik ürün için \"Barkodları oluştur\" düğmesi", "Ürün kartı › Barkodlar: 'Asorti barkodu ekle' (renk ya da bütün renkler + asorti); listeden kaldırma"],
    degisen: ["Asorti barkodları artık her renk × asorti için kendiliğinden listelenmiyor; yalnız kullanıcının oluşturdukları (basılmış eski etiketler okunmaya devam eder)"],
    duzeltilen: ["Tanımlarda olmayan boyutlu stokta (Bağcık 100 Cm / 120 cm) barkod 'kurulamıyor' kalıyordu"] },
  { surum: "1.578.0", tarih: "04.10.2026", eklenen: ["Renk grubu satırında öbür tarafın (alış↔satış) fiyatı bilgi olarak görünüyor"],
    degisen: ["Özel fiyat paneli düzenlenen tarafın renginde çerçeveli; başlık 'ALIŞ fiyatları' / 'SATIŞ fiyatları', sütun 'Tek alış/satış fiyatı' — alış ve satış fiyatlarının ayrı girildiği belirgin"],
    duzeltilen: [] },
  { surum: "1.577.0", tarih: "04.10.2026",
    eklenen: ["Fiyatlandırma matrisinde her rengin yanında açılır grup seçici: listeden gruba al, '+ yeni grup…', gruptan çıkar", "'Adına göre otomatik grupla': adının son kelimesi aynı renkler (Süet, Deri, Baskı…) tek dokunuşla gruplanır", "Her fiyat grubu kendi renginde (seçici, grup adı ve üye etiketleri)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.576.0", tarih: "04.10.2026",
    eklenen: ["Fiyatlandırma matrisinin sağ alt köşesinde 'Tümü tek fiyat' tiki: işaretleyip fiyat yazınca bütün renk ve bedenler aynı fiyat (birimiyle)", "Renk grupları: aynı fiyatlı renk setleri (ör. Deri'de Süetler, Baskılar) — grubun fiyatı bütün renklerine yazılır; renk matriste grup etiketiyle görünür; bir renk tek grupta olur"],
    degisen: [], duzeltilen: [] },
  { surum: "1.575.0", tarih: "04.10.2026", eklenen: ["Fiyatlandırmada her fiyat kutusunun yanında kendi para birimi seçicisi (₺ / $ / €); fiyat grubu / cari fiyatında da"],
    degisen: ["Üstteki tek 'Para birimi' seçicisi ve 'Bu sekmede N fiyat başka birimde, hepsi ₺ olsun mu?' şeridi kaldırıldı; kayıtlı fiyatın birimi kutunun yanından değiştirilir (rakam aynı kalır)"],
    duzeltilen: [] },
  { surum: "1.574.0", tarih: "04.10.2026",
    eklenen: ["Stok kartındaki resme (kapak ve renk resimleri) dokununca büyük hâli açılıyor; orada 'Düzenle' ile değiştirme ve onaylı silme"],
    degisen: ["Resmin köşesindeki × (tek dokunuşla silme) kaldırıldı; silme yalnız Düzenle panelinde, iki dokunuşla"],
    duzeltilen: ["Görsel panelinde kutu boşken Kaydet resmi siliyordu"] },
  { surum: "1.573.0", tarih: "04.10.2026", eklenen: [],
    degisen: ["Reçetedeki hammadde renk kutuları dar düğme; dokununca arama kutusu, yazdıkça süzülen renkler ve 'yeni renk olarak ekle' aynı açılır kutuda (ayrı '＋ Yaz / yeni…' seçeneği kalktı)"],
    duzeltilen: ["Renk kutuları en uzun renk adına göre genişleyip ekranı dolduruyordu"] },
  { surum: "1.572.0", tarih: "04.10.2026", eklenen: [], degisen: [],
    duzeltilen: ["Başka stoktan reçete çek listesinde sayı farklı hammaddeyi sayıyordu (aynı hammadde iki kullanımda tek sayılıyordu, 15 kalemlik reçete 13 görünüyordu); artık reçetedeki kalem sayısı"] },
  { surum: "1.571.0", tarih: "04.10.2026",
    eklenen: ["Reçetedeki hammadde renk kutularında (eşleştir… dahil) '＋ Yaz / yeni renk…': yazdıkça süzülen liste; stokta olmayan renk 'yeni renk olarak ekle' ile reçeteden çıkmadan açılıyor — Tanımlar'a renk kodu + barkod kodu + malzeme tipi + görünüm rengiyle, hammadde stok kartına bütün bedenleriyle eklenip reçete satırına yazılıyor", "Tanımlı olup hammadde kartında olmayan renk aramada 'stoğa eklenir' diye çıkıyor"],
    degisen: ["Reçete kartında ortak miktar ayrı satır yerine hammadde başlık satırında (ekran daha derli toplu)"],
    duzeltilen: ["Bedenli hammaddede açıklama görünmüyor, eklenemiyordu — artık sol hücrede düzenlenip eklenebiliyor"] },
  { surum: "1.570.0", tarih: "04.10.2026",
    eklenen: ["Reçetede satırı olmayan mamul bedeni beden/boy eşleşmesinde turuncu 'eşleştir…' kutusuyla görünüyor; boy seçilince satır en yakın bedenin miktarıyla açılıyor", "Boy/beden de geçmiş reçetelerden hatırlanıyor (kırmızı kutu, 'Eşleştirmeleri onayla' ile onaylanır)"],
    degisen: ["'Hepsi →' eksik bedenleri de dolduruyor", "Kartında bedeni açılmamış hammaddede boy listesi reçetelerde kullanılan boylardan dolduruluyor"],
    duzeltilen: ["Şablon uygulanırken ya da başka stoktan reçete çekilirken karşılığı bulunamayan beden sessizce atlanıyordu (yalnız kısa uyarı)", "Bedene göre miktarı değişen tabanda kaynakta olmayan numara miktar bulunamadığı için düşüyordu"] },
  { surum: "1.569.0", tarih: "04.10.2026",
    eklenen: ["Beden/boyut silinirken onay soruluyor; ürün, reçete ya da siparişte kullanılıyorsa silinmiyor", "Tanımlarda değişiklik 'Tanımlar › düzenleme' yetkisine bağlı", "Kullanıcının rolü/yetkisi/pasifliği yeniden giriş beklemeden oturuma yansıyor"],
    degisen: ["Görüntüleme yetkisi olmayan bölüm (Cari, Üretim, Kasa & Banka, Çek, Finans, Fişler, Modelhane, Fiyat Listesi, Tanımlar) ürün/sipariş kartındaki bağlantılardan da açılmıyor"],
    duzeltilen: [
      "Üretim teslimi geri alınınca o teslimde ayrılan tamir işleri kalıyordu (çiftler iki kez sayılıyordu); tamir teslim alınmışsa geri alma engelleniyor",
      "Teslim geri almada rezervasyon dengesi: ek malzeme fazladan iade ediliyor, artan iadenin bıraktığı rezervasyon geri tutulmuyordu",
      "Planlamada aynı ürün ve renkte farklı kutu seçilmiş sipariş satırları tek üretimde birleşip yanlış kutudan düşüyordu; aynı beden iki satırda gelince ikincisinin malzemesi eksik düşülüyordu",
      "Bekleyen kaydı olan tabloda açılışta tablonun tamamı yerelden alınıyor, başka cihazın bu arada yaptığı değişiklik geri alınabiliyordu — artık yalnız gönderilemeyen kayıtlar yerelden",
      "Tanım kayıtları sıraya girmiyordu (iki hızlı kayıtta eski liste bulutta kalabiliyordu)",
      "Başka cihazda silinen tanım (renk, beden…) bu cihazın sonraki kaydıyla geri geliyordu",
      "İnternetsiz açılışta göç yazmaları bütün tabloyu bekleyen kayda alabiliyordu",
      "Çöp, onay ve rezervasyonlarda gönderilemeyen kayıt açılışta buluttaki eski hâlle eziliyordu",
      "Modelhane'den koleksiyona alırken aynı adlı ürün oluşabiliyordu; resimden model kodu var olan kodla çakışabiliyordu",
      "Kullanıcı ekle/sil/şifre işlemleri bulut cevabından sonra eski tanımlarla yazıyordu",
      "Silinemeyen (ya da onaya giden) ürünün kartı silinmiş gibi kapanıyordu",
    ] },
  { surum: "1.568.0", tarih: "04.10.2026",
    eklenen: [],
    degisen: ["Reçetede 'son şablon/kopya eklemesi' geri alma yalnız en son uygulamayı kaldırıyor (önceki bütün şablon satırları gitmiyor)", "Maliyet (ürün kartı, Maliyet OK, fiyat listesi, maliyet yazdır) bedene göre değişen malzemede ortanca bedenin satırıyla hesaplanıyor"],
    duzeltilen: [
      "Üretimde ustaya elle verilen hammadde, aynı malzemenin her beden satırı için tekrar tekrar düşülüyordu (3 bedende 3 kat çıkış)",
      "Ürün başına 1000 hareketten fazlası atılıyor, en eski hareketler stoktan fişsiz düşüyor ve buluttan siliniyordu — sınır kaldırıldı",
      "Bedene göre farklı miktarlı reçete satırlarında maliyet beden sayısı kadar katlanıyordu",
      "Silinip aynı oturumda Çöp'ten geri yüklenen kaydın tablosunda sonraki bütün yazmalar 'sürüm çakışması'na takılıp buluta gitmiyordu",
      "İnternet kesildiğinde imleç bir kutudaysa klavye, barkod okuyucu ve Ctrl+S ile kayıt girilebiliyordu — kilit klavyeyi de kesiyor",
      "İnternetsiz açılışta rezervasyon / onay / çöp için bekleyen kayıtlar defterden düşüyordu",
      "Yeni renk / Otomatik eşleştir: renk renk ayrı eklenmiş hammaddeye çift satır, tekli renge '2. Renk' satırı açılıyordu; hep aynı renkte kullanılan malzeme (Toka Nikel) yeni rengin adına çevriliyordu",
      "Başka stoktan reçete çekerken aynı hammaddenin ikinci kullanımı (Deri Yüz + Deri Astar) kopyalanmıyordu",
      "Fiyat listesinde 'Bu listeye uygula' sonucu sıfır/eksi olan ürünün grup fiyatını siliyordu; toplu 'Tutar' etiketi fiyatın birimini göstermiyordu",
      "Kâr-zararda kuru girilmemiş döviz maliyet 'kur eksik' uyarısına girmiyordu",
      "Renk adı var olan başka bir renk adına değiştirilebiliyordu (iki aynı adlı renk, kayıtlar karışıyordu)",
      "Son Yönetici'nin rolü düşürülebiliyordu",
      "Stoklu ya da hareketli 'Standart' yer tutucuya ilk renk/beden eklenince stok kayboluyordu",
      "Sipariş teslimi stok/cari/sipariş tablolarını iki kez yazıyordu",
    ] },
  { surum: "1.567.0", tarih: "04.10.2026",
    eklenen: ["Reçete kartında açıklama ('16 Desi Ölçüm', 'Fort', 'şablon: Atom'…) dokununca düzenleniyor, × ile siliniyor; açıklaması olmayan satıra '+ açıklama' ile ekleniyor. Değişiklik o satırın bütün renklerine uygulanıyor. Pozisyon etiketleri ('1. Renk') renk eşleşmesine bağlı olduğu için düzenlenmiyor"],
    degisen: [], duzeltilen: [] },
  { surum: "1.566.0", tarih: "04.10.2026",
    eklenen: ["Reçetede 'Otomatik eşleştir' şeridi: boş kalmış renk eşleşmelerinden çözülebilenler tek dokunuşla doluyor (aynı adlı renk, Standart/sabit malzeme, geçmiş eşleştirme — kırmızı)"],
    degisen: ["Renksiz kullanılan malzeme (hep 'Standart') yeni renge kendiliğinden Standart olarak geçiyor"],
    duzeltilen: ["Reçete kartındaki 'eşleştir…' ve renk listeleri, hammaddenin stok kartı bulunamadığında ya da kartında renk yokken boş açılıyordu; artık o hammaddenin reçetelerde kullanılmış renkleri de listeleniyor"] },
  { surum: "1.565.0", tarih: "04.10.2026",
    eklenen: [],
    degisen: ["Reçete sekmesinde şablon ve 'Başka stoktan reçete çek' araçları tek 'Şablon / kopyala' düğmesinin altında, açılır (kapalı başlar); 'Şablondan / kopyadan eklenen N satır' düğmenin yanında görünür"],
    duzeltilen: [] },
  { surum: "1.564.0", tarih: "04.10.2026",
    eklenen: ["Reçete sekmesinde 'Başka stoktan reçete çek': seçilen stoğun reçetesi bu ürüne kopyalanır — aynı renkler hiç değişmeden, olmayan renkler geçmişten (kırmızı) ya da boş (turuncu 'eşleştir…'), bedenler bu ürüne göre, işçilik ve ara prosesler boşsa doldurulur; 'kopyadan eklenen' satırlar tek dokunuşla geri alınır", "Stok kartında ürüne yeni renk eklenince reçete o renk için kendiliğinden doluyor: hammadde rengi aynı adlı renkten, geçmiş reçetelerdeki eşleştirmeden (kırmızı — kontrol edin) ya da sabit malzemeden (hep aynı renk / Standart); bilinmeyenler turuncu 'eşleştir…' kalıyor"],
    degisen: ["Boy eşleşmesi (bağcık gibi) her mamul bedeni için ayrı seçilebiliyor: bir numarada farklı boy seçilince 'Tüm bedenler' satırı numaralara ayrılıyor"],
    duzeltilen: [] },
  { surum: "1.563.0", tarih: "04.10.2026",
    eklenen: ["Reçete kartında 'Beden eşleşmesi' / 'Boy eşleşmesi' şeridi: her mamul bedeni için hammadde bedeni (taban numarası, bağcık boyu) açılır listeden değiştirilir, 'Hepsi →' ile tüm bedenlere tek seferde; değişiklik o bedenin bütün renklerine uygulanır"],
    degisen: [], duzeltilen: [] },
  { surum: "1.562.0", tarih: "04.10.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Ürüne yeni renk eklenince, yalnız bir mamul renginde tanımlı hammaddelerin kartı liste olarak açılıyor ve yeni renk için hammadde rengi seçilecek yer çıkmıyordu (yalnız 'N renk eksik' yazıyordu); artık ürünün birden fazla rengi varsa kart her zaman renk sütunlu matris, eksik renkte turuncu 'eşleştir…' kutusu", "Boyutlu hammadde (örn. Bağcık 120 cm) tek renkte tanımlıyken de eksik renkler için 'eşleştir…' satırı"] },
  { surum: "1.561.0", tarih: "04.10.2026",
    eklenen: ["Şablondan eklenen reçetede 'Renk eşleştirmelerini kontrol edin' şeridi: geçmişten hatırlanan renk sayısı, boş eşleşme sayısı ve 'Eşleştirmeleri onayla' düğmesi"],
    degisen: ["Şablondan reçete eklerken hammadde rengi normal reçete eklemedeki gibi seçiliyor: mamul rengiyle aynı adlı renk, yoksa geçmiş reçetelerde verilmiş eşleştirme (kırmızı çerçeve — kontrol edin), tek renkli/standart hammaddede o renk; bilinmeyen eşleşme BOŞ bırakılıyor (turuncu 'eşleştir…' kutusu)"],
    duzeltilen: ["Şablondan eklemede kaynak modelin hammadde rengi (örn. Taban 'Kahve') yeni modelin bütün renklerine aynen yazılıyordu"] },
  { surum: "1.560.0", tarih: "03.10.2026",
    eklenen: ["Reçete şablonu bedene göre değişen malzemeleri de taşıyor (taban, fusbet…): hammadde numarası mamul numarasıyla aynıysa her bedene, değilse beden eşleşmesiyle; karşılığı olmayan beden adıyla bildiriliyor"],
    degisen: [],
    duzeltilen: ["Reçeteden şablon oluştururken bedene göre değişen malzemeler (MT230 Taban, Fusbet) şablona girmiyordu; şablondan eklenen reçetede bu hammaddeler eksik kalıyordu"] },
  { surum: "1.559.0", tarih: "03.10.2026",
    eklenen: [],
    degisen: ["Hammadde rengi stokta açılmamışsa reçete hücresinde '(stokta yok)' olarak görünüyor — eskiden listedeki ilk renk gösteriliyordu"],
    duzeltilen: ["Şablondan eklenen reçetede yalnız ilk hammadde (Deri) görünüyor, diğerleri (Astar, Jut, Takviye Bezi, Fort Bombe, Yapıştırıcı…) onun kartına sıkışıyordu; artık her hammadde kendi kartında. Daha önce şablondan eklenmiş reçeteler de kendiliğinden ayrışıyor"] },
  { surum: "1.558.0", tarih: "03.10.2026",
    eklenen: ["Reçete şablonu işçilik ücretlerini ve ara prosesleri de taşıyor (hedefte boş olanlar doldurulur)", "Ürün reçetesinde 'Şablondan eklenen N satır' kaldırma düğmesi"],
    degisen: ["Şablon, en çok satırı olan mamul renginden çıkarılıyor; girmeyen (bedene göre değişen) malzemelerin adı söyleniyor"],
    duzeltilen: ["Şablondan eklemede mamul rengine bağlı hammadde rengi (örn. Kahve Süet mamul → Kahve Süet deri) bütün renklerde aynı kalıyordu; artık her mamul rengi kendi rengini alıyor"] },
  { surum: "1.557.0", tarih: "03.10.2026",
    eklenen: ["İnternet yokken uygulama kilitleniyor: tam ekran 'İnternet bağlantısı yok' — hiçbir kayıt girilemez. Bağlantı gelince bekleyen kayıtlar gönderilip kaldığı yerden devam ediyor; buluta ulaşamadan açıldıysa buluttaki güncel hâliyle yeniden açılıyor"],
    degisen: [], duzeltilen: [] },
  { surum: "1.556.0", tarih: "03.10.2026",
    eklenen: ["Stok: reçetelerde kullanılan ama stokta olmayan hammadde uyarısı ve 'Geri kur' (aynı kimlikle, reçete bağı yerine oturur)"],
    degisen: [],
    duzeltilen: [
      "İnternet/elektrik kesintisinde açılan ya da değiştirilen kayıt buluta hiç gitmeyebiliyordu: yazma düşünce fark belleği geri alınmıyor, internet gelince sonraki yazma o kaydı atlıyordu; başarılı yazma da 'bekleyen' uyarısını kaldırıyor, bir sonraki açılışta kayıt yok oluyordu",
      "Açılışta bekleyen yazma varken fark tabanı yerel kopyadan kuruluyordu (bulutta olmayan kayıt 'var' sayılıyordu); artık bulutun gerçek hâlinden kuruluyor, gönderilemeyen kayıtlar kalıcı bir defterde tutulup mutlaka gönderiliyor",
      "Kasa & Banka, koliler, faturalar, mesajlar, görevler: internetsizken girilen kayıt açılışta buluttaki eski hâlle eziliyordu; artık yerel + buluttaki yeniler birleştiriliyor",
      "Renk (ve ölçü/asorti) barkod kodu çakışması: iki cihazın aynı anda verdiği kodlar yan yana gelebiliyordu; artık kendiliğinden onarılıyor (en eski kodunu korur, diğerine sıradaki boş kod) ve hangi kodun değiştiği bildiriliyor",
    ] },
  { surum: "1.555.0", tarih: "03.10.2026",
    eklenen: ["Stok kartı › Renk ekle: yazılan renk tanımlarda yoksa 'Ortak renk olarak açılsın mı?' soruluyor; onaylanınca Tanımlar'a renk kodu, barkod kodu, malzeme tipi ve görünüm rengiyle açılıp ürüne ekleniyor"],
    degisen: [],
    duzeltilen: ["Stok kartında listede olmayan renk yazılınca Ekle kapalı kalıyor, kutu odağı kaybedince yazılan siliniyordu"] },
  { surum: "1.554.0", tarih: "03.10.2026",
    eklenen: ["Fiyat Listesi: Excel'e aktarma (özel kodlar ayrı sütunlarda) ve resimli Yazdır / PDF — ekranda ne görünüyorsa (süzgeç, düzenlenmiş fiyat, yeni fiyat önizlemesi) o"],
    degisen: [], duzeltilen: [] },
  { surum: "1.553.0", tarih: "03.10.2026",
    eklenen: ["Fiyat Listesi: her satırda stok resmi (tıklayınca büyür)", "Fiyat Listesi: özel kod süzgeci — dolu her özel kod alanı için seçim kutusu, arama özel kodları da tarıyor"],
    degisen: [], duzeltilen: [] },
  { surum: "1.552.0", tarih: "03.10.2026",
    eklenen: ["Paketleme: ürünlerde kullanılan ama tanımı kaybolmuş model renkleri için 'Model renklerini geri kur' — kodlar aynı kalıyor, basılmış barkodlar geçerli"],
    degisen: [],
    duzeltilen: ["Tanımlar tek parça yazıldığı için başka cihazda (ya da bekleyen yazması olan cihazda) eski liste, yeni açılmış model renklerini/renkleri siliyordu; artık yazmadan önce buluttaki hâlle birleştiriliyor, bu cihazda silinenler geri gelmiyor"] },
  { surum: "1.551.0", tarih: "03.10.2026",
    eklenen: [
      "Ürün kartı › Maliyet: 'Maliyet OK' düğmesi — maliyetteki eksikler (fiyatı olmayan hammadde, kur, işçilik…) listeleniyor, onay tarihi ve kimin onayladığı görünüyor; onaydan sonra maliyet değişirse uyarı",
      "Dışarıdan alınan (reçetesiz) üründe maliyet alış fiyatı; Maliyet sekmesinde o da onaylanabiliyor",
      "Fiyat Listesi'nde 'Maliyet (reçete / alış)' kaynağı: maliyet durumu ve tarihi sütunu, 'Yalnız Maliyet OK' süzgeci; üzerine kâr % (ya da tutar) koyup Farklı kaydet ile satış fiyat grubu ya da genel satış fiyatı",
    ],
    degisen: ["Fiyat Listesi'nde Farklı kaydet artık farklı tipteki gruplara da (alıştan satışa) yazabiliyor; yeni grubun tipi seçiliyor"],
    duzeltilen: [] },
  { surum: "1.550.0", tarih: "03.10.2026",
    eklenen: [
      "Fiyat Listesi (Depo menüsü): fiyat grubu ya da genel fiyat seçilince modellerin o fiyatı listeleniyor; fiyatı olmayan boş görünüyor, aynı ekranda yazılıp kaydediliyor",
      "Toplu işlem: yüzde ya da tutar olarak artır/indir, yuvarlama adımı; önce 'Yeni fiyat' sütununda görünüyor",
      "Farklı kaydet: ekrandaki fiyatlar (toplu işlem uygulanmış hâliyle) yeni bir fiyat grubu olarak ya da var olan başka gruba kaydediliyor; birim farklıysa kurla çevriliyor",
    ],
    degisen: [], duzeltilen: [] },
  { surum: "1.549.0", tarih: "03.10.2026",
    eklenen: [
      "Sunucu arşivi: silinen her satır veritabanında ayrıca saklanıyor, uygulamadan silinemiyor (silinen-arsiv.sql); Yönetici Çöp Kutusu altından okuyabilir",
      "Toplu silme alarmı: 10 dakikada 20 ve üstü silme olursa günlüğe yazılıyor ve Yöneticilere mesaj gidiyor",
      "Tanımlardan silinen öğeler (renk, beden, proses, kullanıcı, gider kartı…), görevler ve modeller artık çöpe düşüyor ve geri yüklenebiliyor",
      "Çöpte süresi dolmak üzere olan kayıtlar için uyarı",
    ],
    degisen: [
      "Kalıcı silme ve çöpü boşaltma yalnız Yöneticide; her kayıt en az 30 gün çöpte kalıyor, Boşalt yalnız 30 günden eskileri siliyor",
      "Çöp kutusunda 300 kayıt sınırı yerine 90 gün saklama",
    ],
    duzeltilen: [] },
  { surum: "1.548.0", tarih: "02.10.2026",
    eklenen: [],
    degisen: ["Stok kartlarının bu cihazdaki kopyası her kayıt yolunda görselsiz yazılıyor (üretim teslimi, ara proses, ad değiştirme… önce görselleri de yazıyordu); görseller buluttaki ürün satırında ve görsel deposunda"],
    duzeltilen: ["Stok buluta gönderilemediyse açılışta yerel kopya esas alınırken görseller geri birleştirilmiyordu; sıradaki yazma ürünleri buluta görselsiz gönderebilirdi"] },
  { surum: "1.547.0", tarih: "02.10.2026",
    eklenen: [],
    degisen: ["Sipariş kartında Tedarik Planlama (ve Hammadde İhtiyacı, Fişler, Rezervasyon) açılır bölüm: kart kapalı bölümlerle açılıyor, düğmeye dokununca açılıyor, tekrar dokununca kapanıyor"],
    duzeltilen: [] },
  { surum: "1.546.0", tarih: "01.10.2026",
    eklenen: ["Açılışta fiş defterinden eksik alan onarımı: buluttan yüklenirken kaybolmuş cari/stok hareketi bilgileri (işlem tipi, birim fiyat, ürün adı…) fişin kendi kopyasından geri dolduruluyor"],
    degisen: [],
    duzeltilen: ["Cari hareketinin işlem tipi (Satış/Alış/Tahsilat/Ödeme/İşçilik) ve çek bağı, stok hareketinin birim fiyatı/kuru/ürün adı, ürünün renk başlığı, üretimin ve iş atamalarının sonradan eklenen bilgileri buluta gitmiyordu; başka cihazda ve yeniden açılışta kayboluyordu (Supabase'de tablo-ek.sql çalıştırılmalı)"] },
  { surum: "1.545.0", tarih: "01.10.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["\"Yeniden dene\" fiş defterini göndermiyordu; buluta gidemeyen fiş defteri uyarısı ancak bir sonraki fişte kalkıyordu", "Fiş defteri gönderilemediyse açılışta buluttaki eski defter bu cihazdaki güncel defterin üstüne yazılıyordu (son fişler defterden düşebiliyordu)", "Sipariş kaleminin KDV oranı ve notları, siparişin iptal zamanı ve iptal eden buluta gitmiyordu; başka cihazda ve yeniden açılışta kayboluyordu (Supabase'de siparis-ek.sql çalıştırılmalı)"] },
  { surum: "1.544.0", tarih: "30.09.2026",
    eklenen: ["Silme onayında siparişin çözülecek bağları (satış planlaması, üretim, alış, koli, ayrılmış malzeme) listeleniyor"],
    degisen: ["Sipariş yalnız FİŞ GİRİŞİ varsa (stok/cari hareketi, fiş kaydı, teslim) silinmez, iptal edilir; satışa bağlı alış siparişi, planlanmış satış siparişi gibi yalnız bilgi bağı olan sipariş silinebilir — bağlar silmede de çözülür"],
    duzeltilen: [] },
  { surum: "1.543.0", tarih: "30.09.2026",
    eklenen: ["Cari Hesaplar listesinde Tümü / Genel / Resmi seçimi (satır bakiyesi, üst özet ve dip toplam)", "Kâr-Zarar'da Tümü / Genel / Resmi seçimi", "Fişler listesinde defter süzgeci ve Resmi / Genel + Resmi rozeti", "Anasayfa Toplam Alacak kartında Genel ve Resmi alacak ayrı", "Excel özetinde carilerin Genel ve Resmi bakiyesi ayrı sütun", "Tanımlar › Firma: İşçilik defteri ayarı (varsayılan Genel)"],
    degisen: ["Üretim ve ara proses işçiliği Tanımlar'daki işçilik defterine yazılıyor (ayar girilmezse önceki gibi Genel)"],
    duzeltilen: [] },
  { surum: "1.542.0", tarih: "30.09.2026",
    eklenen: ["Harici barkod: ürün kartı › Barkodlar'da her renk+bedene kutunun/tedarikçinin kendi barkodu girilebiliyor; siparişte, Depo › Okut'ta ve sevkiyatta okutulunca o beden olarak tanınıyor (Supabase'de harici-barkod.sql bir kez çalıştırılmalı)", "Depo › Sevkiyat'ta okutma sonucu kutunun altında kalıcı satır; hatada çift titreşim"],
    degisen: ["Aynı harici barkod iki bedene ya da bizim bir barkodumuzla çakışacak şekilde girilemiyor"],
    duzeltilen: [] },
  { surum: "1.541.0", tarih: "30.09.2026",
    eklenen: ["Sipariş formunda barkod okutmanın sonucu barkod kutusunun altında kalıcı satır olarak (yeşil: eklendi, kırmızı: neden eklenmedi)"],
    degisen: ["Tanınmayan barkodda sebep yazılıyor (bizim etiketimiz değil / koli / atölye parçası / ürün bulunamadı)", "Barkod eklenemeyince telefon çift titriyor (başarılı okuma tek kısa titreşim)"],
    duzeltilen: ["Kamerayla okutulan barkod eklenmeyince hata yalnız ekranın tepesinde birkaç saniye görünüyordu, kameraya bakarken fark edilmiyordu"] },
  { surum: "1.540.0", tarih: "30.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Renk ve özel kod arama kutularında adın tamamı yazılınca ('Kahve') liste süzülmeyi bırakıp bütün renkleri açıyordu; artık tam eşleşen en üstte, o adla başlayanlar ('Kahve Baskı', 'Kahve Deri') altında. Seçili kutuya yazmadan tıklayınca tüm liste açılmaya devam ediyor"] },
  { surum: "1.539.0", tarih: "30.09.2026",
    eklenen: ["Çek formunda Defter seçimi (Genel / Resmi / Muhasebe — carideki gibi); çek listesinde Resmi / Genel + Resmi rozeti"],
    degisen: ["Çekin cari girişi, cirosu, iadesi ve tahsilde kasa/banka hareketi çekin kendi defterine yazılıyor (önce giriş hep Genel, tahsil hep Muhasebe'ydi)", "Cari kartından çekle girilen hareketin defteri çeke de geçiyor"],
    duzeltilen: [] },
  { surum: "1.538.0", tarih: "30.09.2026",
    eklenen: ["Kâr-zarar raporunda kuru olmayan para birimi uyarısı (o tutarlar TL gibi sayıldığında)"],
    degisen: ["Virman ve çek tahsilinin kasa/banka hareketi 'Muhasebe' (Genel + Resmi) deftere yazılıyor", "Silme yetkisi olmayan kullanıcının kasa/banka hareketi düzenlemesi yönetici onayına düşüyor"],
    duzeltilen: ["Sipariş iptal/silme bekleme sırasında başka ekranda yapılan değişiklikleri eziyordu (güncel veri üzerinden yazılıyor)"] },
  { surum: "1.537.0", tarih: "29.09.2026",
    eklenen: [],
    degisen: ["Planlama sekmesinde [X] geçerli planlamayı geri almıyor; yalnız bağlı kaydı silinmiş planlamayı temizliyor (geri almak için üretimi / alışı kendi ekranından silin)", "Kasa/banka: hesap düzenleme formu şeridin altında; hareketli hesapta sil ikonu pasif; virman hedefinde pasif hesaplar yok", "Ürün kartında sekme ve Stok Bilgileri blok düzeni tek 'Düzeni kaydet' çubuğuyla kaydediliyor", "Tümü/Genel/Resmi seçimi (kasa) ve defter/para birimi seçimi (cari) gizlenemez blok", "Kullanılmayan onarım fonksiyonları kaldırıldı"],
    duzeltilen: ["Peşin ödemeli ALIŞ fişi tedarikçi borcunu iki katına çıkarıyordu (peşin ödeme cariye 'Tahsilat' yönüyle yazılıyordu); düzeltildi ve mevcut kayıtlar açılışta bir kez onarılıyor", "Proseste kısmi teslimde kalan çiftler kayboluyordu: kalan kısım artık aynı ustada açık iş olarak kalıyor, adım ve üretim eksik miktarla bitmiş sayılmıyor", "Peşinli fiş cari ekstresinde, Fişler listesinde ve fiş çıktısında fiş + peşin toplanıyordu (1000 ₺ fiş 2000 ₺ görünüyordu)", "Şahsi çek ciro edilebiliyor / tahsile verilebiliyordu (ikinci cariye de ödeme yazılıyordu)", "Silinen siparişin numarası yeni siparişe veriliyordu (çöpteki numaralar artık sayılıyor)", "Fişte elle eklenen miktar siparişe ya da koliye bağlı satıra karışıyordu", "Üretim teslimindeki malzeme iadesi alış rezervasyonuna kaydedilmiyordu", "Planlama geri almada çok bedenli satırda yalnız son beden temizleniyordu", "Mamul deposunda son proseste teslim alınan çiftler hem stokta hem üretimde sayılıyordu", "Kasa koşan bakiyesi tarihe göre değil giriş sırasına göre hesaplanıyordu", "Kasa hareketi düzenlenince cari hareketin açıklaması (fiş no dahil) eziliyordu", "Excel özetinde cari bakiyesi para birimleri karıştırılarak toplanıyordu", "Düzen kipinde sürükleme blok yer değiştirdikten sonra takılı kalabiliyordu", "Aynı anda kaydedilen iki ekran düzeninden biri kayboluyordu", "Modelhane numune tarihi gece yarısından sonra önceki güne düşüyordu", "Kasa açıklamasında kur bilgisi yanlışlıkla gizlenebiliyordu", "Test koşusu hiç var olmayan bir birim testini çağırıyordu (her koşu 'davranış değişti' bitiyordu)"] },
  { surum: "1.536.0", tarih: "29.09.2026",
    eklenen: ["Kasa/banka ekran düzeninde yeni blok: 'Defter seçimi (Tümü / Genel / Resmi)' — hareket tablosunun (ekstre) altına da taşınabilir"],
    degisen: [],
    duzeltilen: ["Kasa düzeninde hareket listesinin üstündeki Tümü/Genel/Resmi seçimi listeyle birlikte hep üstte kalıyordu, aşağı indirilemiyordu"] },
  { surum: "1.535.0", tarih: "29.09.2026",
    eklenen: [],
    degisen: ["Kasa/banka işlem düğmeleri kendi renginde: Tahsilat yeşil, Ödeme kiremit, Virman mavi (seçiliyken dolu)"],
    duzeltilen: ["Düzen kipinde uzun blok (hareket listesi) en üstteyken aşağı taşınamıyordu: kipte bloklar kısa önizleme (en çok 220 px), sürüklerken ekran kenarında sayfa kendiliğinden kayıyor"] },
  { surum: "1.534.0", tarih: "29.09.2026",
    eklenen: ["Kasa ve banka detayında ekran düzeni: İşlem düğmeleri + formlar ve Hareket listesi blokları (kasa ve banka ayrı düzen)"],
    degisen: ["Kasa/banka detayı başlığı mor şerit; Düzenle, Pasife Al ve Sil alttaki yazılı düğmeler yerine şeritte küçük ikon (cari/ürün kartıyla aynı)"],
    duzeltilen: [] },
  { surum: "1.532.0", tarih: "29.09.2026",
    eklenen: [],
    degisen: ["Kasa & Banka hareket satırında otomatik açıklamanın cari adı / işlem tipi / 'Tahsilat (TL Kasa)' parçaları gösterilmiyor — satırda zaten rozet olarak var; elle yazılan not ve kur bilgisi kalıyor"],
    duzeltilen: [] },
  { surum: "1.531.0", tarih: "29.09.2026",
    eklenen: ["Tedarik planlamada çoklu seçim: satırlar (ürün + renk) işaretlenip toplu olarak üretime (her satır ayrı üretim) ya da tek tedarikçiye alış siparişine (her satır ayrı sipariş ya da tek siparişte topla) gönderilir", "Toplu işlemden sonra oluşan iş emirleri / alış siparişleri tek belgede: Yazdır, PDF, WhatsApp, E-posta"],
    degisen: ["Üretim planlaması ürün + renk bazında gruplanıyor (farklı modellerin aynı adlı rengi tek üretime karışmıyor)", "Ürün kartı şeridi: ad, düzenlenebilir kapak görseli, kategori, toplam ve alış/satış/stok değeri tek blokta (önce ad ayrı satırda, altında ikinci bir görselle bilgi satırı vardı)"],
    duzeltilen: [] },
  { surum: "1.530.0", tarih: "29.09.2026",
    eklenen: [],
    degisen: ["Cari kartı: açıkken başlık mor şerit — ad, alacak/borç, düzenle/pasif/sil; alt satırında Genel/Resmi bakiye, Ekstre Yazdır, Pasife Al ve düzen ikonu (bakiye özeti ve ekstre artık gövdede ayrı blok değil)", "Ürün kartı: açıkken başlık mor şerit, düzen ikonu şeritte (sekme düzeni ve Stok Bilgileri blok düzeni birlikte açılır)"],
    duzeltilen: [] },
  { surum: "1.529.0", tarih: "29.09.2026",
    eklenen: [],
    degisen: ["Sipariş kartı üst şeridi: durum, düzenle/sil, yazdır/PDF/WhatsApp/e-posta, fiş para birimi + toplam ve düzen ikonu tek mor şeritte (önce üç ayrı satırdı); para birimi artık ayrı düzen bloğu değil"],
    duzeltilen: [] },
  { surum: "1.528.0", tarih: "29.09.2026",
    eklenen: ["Düzenleme kipinde blok genişliği fareyle/parmakla sağ kenardan çekilerek ayarlanır (12 sütunluk ızgarada 1–12 sütun); yan yana sığan bloklar aynı satıra geçer"],
    degisen: ["Blok mor çubuğunun her yerinden tutulup sürüklenir (önce yalnız küçük ⠿ ikonundan)", "Düzenleme çubuğu inceldi; genişlik 'N/12' olarak görünür"],
    duzeltilen: [] },
  { surum: "1.527.0", tarih: "29.09.2026",
    eklenen: ["Sipariş kartı: düzen ikonu — Not, Para birimi çevirisi, Kalemler, Tedarik ve fiş geçmişi, Koliler, Teslim alma/sevk blokları sıralanır, genişliği ayarlanır, gizlenir (Kalemler hep görünür)"],
    degisen: ["Tanımlar > Görünüm > Ekran Düzeni listesine sipariş kartı eklendi"],
    duzeltilen: [] },
  { surum: "1.526.0", tarih: "29.09.2026",
    eklenen: [],
    degisen: ["Düzen düğmesi küçük ikon (sil/pasif ikonları gibi): mor yazılı 'Düzeni değiştir' ve 'Sekmeleri düzenle' düğmeleri çok yer kaplıyordu; ad ipucunda"],
    duzeltilen: [] },
  { surum: "1.525.0", tarih: "29.09.2026",
    eklenen: ["Cari kartı: 'Düzeni değiştir' — Bakiye özeti, Sekmeler, Ekstre/Pasife al blokları sıralanır, genişliği ayarlanır, gizlenir", "Cari kartı > Hareketler: Fiş ve işlem düğmeleri, Defter/para birimi seçimi, Hareket listesi blokları"],
    degisen: ["Cari kartında düzenleme panelleri (ad/tip, fiyat grubu, personel) bakiye özetinin üstünde açılıyor", "Tanımlar > Görünüm > Ekran Düzeni listesine cari kartının iki düzeni eklendi"],
    duzeltilen: [] },
  { surum: "1.524.0", tarih: "29.09.2026",
    eklenen: ["Ürün kartı: 'Sekmeleri düzenle' — sekmelerin sırası sürükleyerek/oklarla değişir, kullanılmayan sekme gizlenir (Stok Bilgileri hep görünür)", "Ürün kartı > Stok Bilgileri: Stok durumu, Renkler ve bedenler, Renk/beden ekle bölümleri 'Düzeni değiştir' ile sıralanır, genişliği ayarlanır, gizlenir"],
    degisen: ["Tanımlar > Görünüm > Ekran Düzeni listesine ürün kartının iki düzeni eklendi"],
    duzeltilen: [] },
  { surum: "1.523.0", tarih: "29.09.2026",
    eklenen: ["Tanımlar > Görünüm > Ekran Düzeni: düzeni değiştirilebilen ekranlar, nerede oldukları ve kayıtlı düzeni varsayılana döndürme"],
    degisen: ["Sipariş ve fiş formundaki 'Düzen' düğmesi belirgin: mor çerçeveli 'Düzeni değiştir' (önce küçük gri yazıydı, görünmüyordu)"],
    duzeltilen: [] },
  { surum: "1.522.0", tarih: "29.09.2026",
    eklenen: ["Ekran düzeni: sipariş formunda ve fiş formunda 'Düzen' düğmesi — bloklar sürüklenerek (ya da oklarla) sıralanır, genişliği Dar / Yarım / Tam seçilir, gizlenir; Varsayılana dön; düzen bütün cihazlarda geçerli (Tanımlar yetkisi olan değiştirir)", "Boyut ayarlarına 'Çok küçük' seçeneği (küçük ekranlar için)"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.521.0", tarih: "29.09.2026",
    eklenen: ["Tanımlar > Görünüm > Boyut: genel ölçek, düğme boyutu ve giriş kutusu boyutu (Küçük / Normal / Büyük / Çok büyük) — bütün ekranlarda anında geçerli, cihaz başına saklanır; Varsayılana dön"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.520.0", tarih: "29.09.2026",
    eklenen: [],
    degisen: ["Fiş formunda (alış ve satış) Kaydet / Vazgeç fişin başlık satırında (para birimi ve defterin yanında), kaydetmeden önceki onay kutusu formun en üstünde; Açıklama fiş bilgilerinin hemen altında", "Yeni sipariş formunda Kaydet / Vazgeç sayfa başlığının ('Alış Siparişi' / 'Satış Siparişi') sağında"],
    duzeltilen: [] },
  { surum: "1.519.0", tarih: "29.09.2026",
    eklenen: [],
    degisen: ["Sipariş formunda (alış ve satış, yeni ve düzenleme) Kaydet / Vazgeç düğmeleri formun en üstünde; Not ve Cari Defteri tedarikçi/müşteri ve tarihlerin altında — kalem girişindeki 'Ekle' ile karışmıyor"],
    duzeltilen: [] },
  { surum: "1.518.0", tarih: "29.09.2026",
    eklenen: ["Cari Hesaplar listesinin altında dip toplam: listelenen carilerin Alacak (+), Borç (−) ve Net toplamı (para birimi başına); üst özette Net"],
    degisen: ["Cari Hesaplar listesinde her carinin bakiyesi Alacak ve Borç olarak iki ayrı sütunda"],
    duzeltilen: [] },
  { surum: "1.517.0", tarih: "28.09.2026",
    eklenen: ["Finans raporlarına 'Alacak (TL)' (+), 'Borç (TL)' (−) ve kendi para biriminde işaretli 'Bakiye' sütunları"],
    degisen: ["Alacaklar ve Borçlar raporu: alacak ve borç ayrı sütunda, alt toplamda Net Etki = alacak − borç (ör. 300 bin alacak, 250 bin borç → 50 bin net alacak); sıralama önce alacaklar"],
    duzeltilen: ["Alacaklar ve Borçlar raporunun toplamı alacakla borcu birbirine ekliyordu (TL Karşılığı işaretsizdi)"] },
  { surum: "1.516.0", tarih: "28.09.2026",
    eklenen: ["Fişte 'Siparişten seç' tablosunda her satırın sağında Ekle: satır Kalem Ekle alanına yüklenir (ürün, renk, kalan adetler, siparişin fiyatı ve KDV'si); adetler asorti ya da elle değiştirilip eklenir, satırlar siparişe bağlı yazılır. Kalanı aşan miktar 'sipariş fazlası', siparişte olmayan beden serbest satır olur"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.515.0", tarih: "28.09.2026",
    eklenen: ["Sipariş formunda (yeni sipariş ve düzenleme) satır sonunda 'satırı sil' düğmesi: satırın bütün bedenleri tek tıkla çıkar; planlanmış/teslim alınmış satırda yok"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.514.0", tarih: "28.09.2026",
    eklenen: ["Fiş formunda satır sonunda 'satırı sil' düğmesi: satırın bütün bedenleri (koli satırında o koliler) tek tıkla fişten çıkar", "Fişte ve sipariş formunda eklenmiş satırın KDV oranı değiştirilebiliyor; seçilen oran satırın bütün bedenlerine uygulanır (kilitli sipariş satırında yalnız gösterilir)"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.513.0", tarih: "28.09.2026",
    eklenen: ["Sipariş formunda bedenleri farklı fiyatlı satırda da fiyat kutusu: yazılan fiyat satırın bütün bedenlerine uygulanır"],
    degisen: [],
    duzeltilen: ["Sipariş düzenlerken satır fiyatı yalnız son bedene yazılıyordu (ör. 550 yazıldı, kart '0–550 ₺' ve toplam 550 gösterdi); artık bütün bedenlere uygulanıyor. Para birimi değişikliği de aynı hatadan etkileniyordu"] },
  { surum: "1.512.0", tarih: "28.09.2026",
    eklenen: ["Sipariş İPTALİ: işlem görmüş sipariş silinmez, 'İptal' durumunda kalır; onayda hangi fişlerin bağımsız kalacağı, hangi alış/üretimin devam edeceği, kaç koli ve ne kadar ayrılmış malzemenin serbest kalacağı gösteriliyor", "Veri Denetimi: silinmiş siparişlerin fişlerindeki bağ kalıntısını çözen 'Bağları çöz' (fiş, stok, cari değişmez)"],
    degisen: ["Sipariş silinirken/iptal edilirken fişler artık SİLİNMİYOR: stok ve cari hareketleri bağımsız fiş olarak kalır, sipariş numarası '(iptal)' ekiyle bilgi olarak durur", "Satış siparişine bağlı alış siparişi ve üretim emri devam ediyor, yalnız bağı kopuyor (önce 'önce bağlı alışı silin' deniyordu); gelen/üretilen mal serbest stoğa giriyor", "İptal edilen siparişin hammadde rezervasyonları ve alış kalemlerindeki payı kalkıyor; kolileri siparişsiz kalıyor ve Mamul Deposu'nda serbest sayılıyor", "Stok ekranında 'bağlı sipariş silinmiş' artık sorun olarak listelenmiyor"],
    duzeltilen: ["Fişi kesilmiş sipariş silinince fişin stok ve cari hareketleri de siliniyordu (teslim edilmiş mal stoğa dönüyor, müşteri borcu siliniyordu; fatura/çek/kasa kilitleri atlanıyordu)", "Silinen siparişin ayırdığı malzeme serbest stoğa düşmüyordu"] },
  { surum: "1.511.0", tarih: "28.09.2026",
    eklenen: ["Sipariş çıktısında her model için beden beden Toplam satırı ve sonda genel toplam (model sayısıyla)"],
    degisen: ["Sipariş çıktısı (yazdır, PDF, WhatsApp, e-posta) sipariş kartı düzeninde: her model çerçeveli ayrı blok, solda büyük resim ve model adı, sağda Renk | bedenler | Adet | Birim | Tutar; her model kendi bedenleriyle"],
    duzeltilen: ["Sipariş çıktısında adres yokken müşteri kodunun başında boşta kalan nokta"] },
  { surum: "1.510.0", tarih: "28.09.2026",
    eklenen: ["Sipariş çıktısında çok renkli modelin altında model ara toplamı (adet ve tutar)"],
    degisen: ["Sipariş çıktısı (yazdır, PDF, WhatsApp, e-posta) model model gruplu: model adı ve resmi bir kez, renkler altında; beden başlığında 'Standart' yazmıyor, renk sütununda ürünün renk başlığı"],
    duzeltilen: [] },
  { surum: "1.509.0", tarih: "28.09.2026",
    eklenen: [],
    degisen: ["Sipariş silinirken bağlı fiş hareketi (stok ya da cari) varsa sipariş her zaman bağlı kayıtlarıyla birlikte siliniyor; onaylı silme de aynı yoldan"],
    duzeltilen: [] },
  { surum: "1.508.0", tarih: "28.09.2026",
    eklenen: ["Fişte 'Siparişten seç': siparişin kalanı 'kolide' ve 'kolisiz' olarak ayrı gösteriliyor (kalan = kolide + kolisiz); kolisiz tablo yalnız koliye girmemiş malı gösteriyor"],
    degisen: ["'Kolisiz kalanı ekle' artık yalnız koliye girmemiş malı ekliyor (önce siparişin bütün kalanını ekliyordu)"],
    duzeltilen: ["Önce kolisiz kalan sonra koliler eklenince aynı mal iki kez fişe düşebiliyor ya da kolisiz satır siliniyordu"] },
  { surum: "1.507.0", tarih: "28.09.2026",
    eklenen: [],
    degisen: ["'Standart' yer tutucusu artık gösterilmiyor: ürün kartı Stok Hareketleri ve Stok Durumu matrisi (başlık 'Miktar'), ihtiyaç/planlama/hammadde ihtiyacı/teslim alma/paketleme/atölye/sipariş kartı beden başlıkları, kritik stok ipucu, veri denetimi mesajları, uyarı ve bildirimler, siparişten fiş cari açıklaması, üretim ve reçete çıktıları"],
    duzeltilen: [] },
  { surum: "1.506.0", tarih: "28.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Mamul Deposu'nda bir sipariş için koliye konmuş (henüz sevk edilmemiş) mal o siparişin 'açık' / 'üretilmeli' rakamında sayılıyordu; artık siparişin kendi kolisi açığı kapatıyor (başka siparişler için yine serbest sayılmıyor)"] },
  { surum: "1.505.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Cari ekstresi sade görünümde ödeme/tahsilat satırı iki satır yüksekliğindeydi (ödeme rozeti kendi satırına düşüyordu); artık tek satır", "Ürünsüz işçilik kaydında açıklama ekstrede iki kez yazıyordu", "Fişte 'Siparişten seç' kolilerinde 'N koli ekle' ve 'Tümünü ekle' kolileri depodaki kayıt sırasıyla alıyordu; artık koli koduna göre (K-2, K-10'dan önce)"] },
  { surum: "1.504.0", tarih: "27.09.2026",
    eklenen: ["Faturası kesilmiş (numara almış) fiş geri alınamaz/silinemez; Fişler listesinde 'Faturası kesildi' kilidi (e-fatura bağlantısına hazırlık)"],
    degisen: [],
    duzeltilen: ["Depo > Sevkiyat'tan koli okutularak açılan satış fişi siparişte seçilen KDV oranını değil ürünün oranını kullanıyordu"] },
  { surum: "1.503.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Sipariş formunun kalem tablosunda notlar rengin altında değil yanında"],
    duzeltilen: [] },
  { surum: "1.502.0", tarih: "27.09.2026",
    eklenen: ["Siparişte KDV: satır eklenirken fiyatın yanında KDV oranı seçiliyor (ürünün oranıyla gelir); kalem tablosunda KDV sütunu ve altta oran bazında KDV ile KDV dahil toplam"],
    degisen: [],
    duzeltilen: ["Siparişten kesilen satış fişi (Siparişten seç, koli okutma, teslim) KDV'yi hiç taşımıyordu: KDV açıkken cariye KDV'siz yazılıyor, faturası çıkmıyordu. Artık siparişteki oran, oransız eski satırda ürünün oranı kullanılıyor"] },
  { surum: "1.501.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Fişte KDV oranı satır EKLENİRKEN seçiliyor (fiyatın yanında, ürünün oranıyla gelir); eklenen satırda oran yalnız gösteriliyor, değiştirmek için satır silinip yeniden eklenir"],
    duzeltilen: [] },
  { surum: "1.500.0", tarih: "27.09.2026",
    eklenen: ["E-fatura altyapısı (bağlantı yok, Aşama 2): Fişler'de satış fişinin İşlemler menüsünden 'Fatura taslağı' — önizleme (satıcı/alıcı, satırlar, oran bazında KDV, yazıyla tutar, TASLAK filigranı), eksik listesi (gönderimi engelleyenler kırmızı, bakılacaklar turuncu), taslak kaydı, UBL-TR 1.2 XML (deneme), yazdır", "Tanımlar > Firma > E-Fatura: e-Fatura ve e-Arşiv serisi, senaryo (Temel/Ticari), gönderici etiketi, MERSİS ve ticaret sicil no", "Cari kartında e-Fatura mükellefiyeti (bilinmiyor / mükellef / değil) ve posta kutusu etiketi", "Fişler listesinde faturası olan fişe rozet", "Faturalar bulut tablosu (faturalar.sql) ve yedeğe dahil"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.499.0", tarih: "27.09.2026",
    eklenen: ["Hammadde maliyeti önce son alışlardan: o rengin (boy yazılıysa o boyun) son 3 aydaki alışlarının miktar ağırlıklı ortalaması; son alış 3 aydan eskiyse TL fiyat o günün dolar kuruyla dolara çevrilip bugünkü kurla güncelleniyor; alış yoksa eskisi gibi kural/kart fiyatı", "Maliyet dökümünde fiyatın kaynağı yazıyor (ör. 'Son 3 ay 2 alış ortalaması')"],
    degisen: ["Ürün kartı Maliyet sekmesi ve çıktısı, kâr/zarar, stok değeri, üretimdeki mal, maliyet farkı ve modelhane aynı maliyeti kullanıyor", "Kâr/zarar: satılan mamulün maliyeti reçetedeki hammaddelerden (işçilik ayrı satırda), reçetesizse kart fiyatı", "Alıştan gelen birim fiyat maliyet dökümünde elle değiştirilmiyor (fiyatı alış fişi belirliyor)"],
    duzeltilen: ["Kâr/zarar raporunda üretilen mamulün maliyeti kart alış fiyatı boş olduğu için 0 sayılıyordu"] },
  { surum: "1.498.0", tarih: "27.09.2026",
    eklenen: ["Kâr/zarar raporunda fiyatı bulunamayan satış satırı varsa sayısıyla uyarı"],
    degisen: ["Kâr/zarar satış geliri KDV hariç (KDV'li fişte matrah)"],
    duzeltilen: ["Kâr/zarar raporunda satış geliri 0 görünüyordu: fiyat stok hareketinden okunuyordu, fiş fiyatı cari hareketine yazıyor; artık cari tarafından okunuyor (eski fişler de düzeldi)"] },
  { surum: "1.497.0", tarih: "27.09.2026",
    eklenen: ["Cari açarken ve cari kartında vergi no / TC kimlik no kontrol basamağıyla doğrulanıyor (yazarken altta uyarı; hatalıysa kaydederken soruluyor)", "Aynı vergi no ya da TCKN ile kayıtlı cari varsa uyarı ve kaydederken soru", "Tanımlar > Firma'da firmanın kendi vergi no'su da kontrol ediliyor"],
    degisen: ["Geçerli vergi no boşluk/nokta/tire olmadan yalın rakam olarak kaydediliyor"],
    duzeltilen: [] },
  { surum: "1.496.0", tarih: "27.09.2026",
    eklenen: ["Fişlerde KDV (e-fatura hazırlığı, Aşama 1): Tanımlar > Firma'da 'Fişlerde KDV uygula' anahtarı (varsayılan kapalı) ve mamul/diğer varsayılan oranları; ürün kartında ürüne özel oran; satış ve alış fişinde satır bazında KDV sütunu ve dipte matrah / oran bazında KDV / KDV dahil toplam; cariye KDV dahil tutar, matrah ve KDV ayrı saklanır; fiş çıktısında matrah ve KDV satırları", "Cari kartında vergi dairesi, TCKN, il ve ilçe; firma bilgilerinde vergi dairesi ayrı alan, il/ilçe"],
    degisen: ["Veri denetimi KDV'li fiş satırında tutarı matrah + KDV ile karşılaştırıyor"],
    duzeltilen: [] },
  { surum: "1.495.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Renk alanının başlığı üretim ve planlamada da: üretim formu, üretim kartı (hammadde ihtiyacı, çıkan hammadde), iş emri ve reçete çıktısı, tedarik planlama, hammadde ihtiyacı ve satın alma paneli, sipariş kartı; karışık malzeme tablolarında ortaksa tek başlık, değilse ara başlık satırı; bedensiz satırda 'Kalınlık: 2 mm'"],
    duzeltilen: [] },
  { surum: "1.494.0", tarih: "27.09.2026",
    eklenen: ["Stok kartında ve stok açarken 'renk alanının başlığı': Renk yerine Baskı, Kalınlık, Tip, Marka, Cins ya da serbest ad; kart, fiş, sipariş, reçete ve fiş listelerinde o ad yazar"],
    degisen: ["Farklı başlıklı ürünlerin karıştığı fiş/sipariş kalem tablolarında ve Fişler/ekstre listesinde: başlık ortaksa sütunda o, farklıysa başlık değiştiği yerde ara başlık satırı"],
    duzeltilen: ["Fiş kalem tablosunda 'Standart' ve boş bedenli ürünler iki ayrı miktar sütunu açıyordu"] },
  { surum: "1.493.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Renksiz/bedensiz ürün kararı tek yerde: bütün renk (beden) değerleri boş ya da yer tutucuysa ya da hiç yoksa ürün renksiz (bedensiz); fiş, sipariş, reçete ve stok aynı kuralı kullanıyor"],
    duzeltilen: ["Reçetede renksiz hammadde (renk/beden boş kayıtlı ya da hiç varyantı olmayan) eklenemiyordu: boş renk kutuları, 'eşleşmedi' uyarısı ve beden eşleştirmesi çıkıyordu; artık renk eşleştirmesi ve ambalaj sorusu yok, mamul renk başına tek satır yazılıyor", "Reçete, rezervasyon, MRP ve planlamada renksiz hammaddenin stoğu (boş kayıtlı varyant) 0 görünebiliyordu", "Stokta gerçek renk/beden eklenince boş kayıtlı yer tutucu satır da kaldırılıyor (üzerinde iş yoksa)"] },
  { surum: "1.492.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Yenileyince sol üstte bir an varsayılan (eski) logo görünüyordu: son görülen firma logosu ve adı cihazda saklanıyor, açılış ilk kareden onlarla", "Yenileyince üst menü sekmeleri açılıp daralıyordu (yazı tipi inmeden ölçülüyordu): son sığdırma kademesi hatırlanıyor, yazı tipi gelmeden daha açığa geçilmiyor"] },
  { surum: "1.491.0", tarih: "27.09.2026",
    eklenen: ["Sipariş formunda beden kutularının yanında toplam ve tutar"],
    degisen: ["Sipariş formu fişle aynı düzende: ürün/renk, ardından asorti (dar) → bedenler → toplam → birim fiyat → P.B. → tutar → Ekle; geniş ekranda tek satır, telefonda ürün/renk üstte; proses notları altında"],
    duzeltilen: ["Sayfa yenilenince bir an eski tema (bej zemin, kahve üst çubuk) görünüyordu: açılış ekranı, başlatıcı ve uygulama simgesi ayarı yeni temanın renklerinde", "Telefonda açılışta ilk kare masaüstü düzeniyle çiziliyordu (üstte şerit girip çıkıyor, alt sekme çubuğu sonradan beliriyordu); mobil düzen ilk karede uygulanıyor", "Üst menü grupları her veri yüklemesinde söküp yeniden kuruluyordu"] },
  { surum: "1.490.0", tarih: "27.09.2026",
    eklenen: ["Fiş formunda eklenecek kalemlerin tutarı (miktar × beden fiyatı)"],
    degisen: ["Fiş formunda sıra soldan sağa: asorti (dar, iki katlı) → bedenler → toplam → fiyat → P.B. → tutar → Ekle; telefonda üstte ürün/renk, altta bu grup; geniş ekranda hepsi tek satır", "Fiş formunda koli/sipariş sütunu geniş ekranda sağda dar, daha dar ekranda altta"],
    duzeltilen: [] },
  { surum: "1.489.0", tarih: "27.09.2026",
    eklenen: ["Fiş formunda beden kutularının yanında toplam miktar"],
    degisen: ["Fiş formunda miktar kutuları, toplam, birim fiyat ve Ekle tek grup: ürün/renk yanına sığmazsa hep birlikte alt satıra iniyor, asorti bir altında"],
    duzeltilen: [] },
  { surum: "1.488.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Fiş formunda Ekle düğmesi ürün/renk/ölçü/fiyat ile aynı satırda; bedenli üründe (birden çok miktar kutusu) alt satırda"],
    duzeltilen: [] },
  { surum: "1.487.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Bilgi mesajları (\"1 kalem eklendi\" gibi) ekranın üstünde çıkıyor"],
    duzeltilen: ["Fiş formunda ölçü seçmeli üründe (Boyut) fiyat telefonda alt satıra kayıyordu; ürün/renk/ölçü/fiyat kutuları daraltıldı, tek satıra sığıyor", "Bilgi mesajı sol altta Kaydet/Vazgeç düğmelerinin üstünü kapatıyordu"] },
  { surum: "1.486.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Fiş formunda para birimi fiyatla aynı alanda, üst satırda (sipariş formundaki gibi)", "Fiş formunda 'Kalemlere Ekle' yerine yeşil 'Ekle' düğmesi (siparişle aynı)"],
    duzeltilen: [] },
  { surum: "1.485.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Fiyatlandırma matrisinde fişe gelecek (uygulanan) fiyat kırmızı: hücrelerdeki fiyat kırmızı yazıyor, uygulanan renk/beden/renk+beden fiyat kutusu kırmızı zeminli; başka fiyatın altında kalan (uygulanmayan) fiyat normal renkte",
      "Fiyatlandırmada para birimi değişince var olan fiyatlar için soru: aynı rakamla yeni birim, kurla çevir ya da dokunma"],
    duzeltilen: ["Fiyatlandırmada seçilen para birimi kart kapanınca eski hâline dönüyordu; artık ürüne kaydediliyor", "Boş hücrelerde '12 ₺ $' gibi iki birim yan yana yazmıyor"] },
  { surum: "1.484.0", tarih: "27.09.2026",
    eklenen: [],
    degisen: ["Fiş ve sipariş formunda fiyat kutusu renk/ölçü seçilince fiyatlandırmadan kendiliğinden doluyor: seçili ölçülerin fiyatı tek ise o yazılıyor; farklıysa miktar altında ölçü ölçü görünüyor"],
    duzeltilen: ["Tek boyut seçilince fiyat kutusu boş kalıyor, fiyat yalnız miktarın altında kırmızı ipucu olarak görünüyordu"] },
  { surum: "1.483.0", tarih: "27.09.2026",
    eklenen: ["Fiyatlandırmada kutusu kapalı ama kayıtlı fiyatın yanında × ile silme"],
    degisen: [],
    duzeltilen: ["Fiyatlandırmada fiyat kutusu boşaltılınca fiyat silinmiyordu, eski fiyat geri geliyordu; artık kutuyu boşaltıp çıkmak (ya da 0 yazmak) o fiyatı siliyor"] },
  { surum: "1.482.0", tarih: "27.09.2026",
    eklenen: ["Fiş formunda miktar kutularının altında her bedenin fiyatlandırma fiyatı; fiş satırında 'farklı' yerine beden beden fiyat dökümü", "Fiyatlandırma matrisinde kilitli hücrelerde ve boş kutularda satışta uygulanacak fiyat (gri) ve kaynağı"],
    degisen: ["Fiyatlandırmada 'tek fiyat' kutuları kayıtlı kuraldan açılıyor: beden fiyatı olan beden işaretli, renk fiyatı olmayan renk (ölçü fiyatı varken) kapalı; kutusu kapalı ama kayıtlı kural 'geçerli' diye görünüyor", "Öncelik açıklaması: renk fiyatı o rengin bütün bedenlerinde geçer"],
    duzeltilen: ["Bedenlere girilen fiyatlar satış/alış fişine ve siparişe çekilmiyordu (tek fiyat bütün bedenlere yazılıyordu); elle fiyat yazılmadıkça her beden kendi fiyatını alıyor", "Siparişte ürün seçilince kuralın para birimi kalemin birimine çevriliyor"] },
  { surum: "1.481.0", tarih: "26.09.2026",
    eklenen: ["Ürün kartı ▸ Fiyatlandırma: para birimi seçimi (₺/$/€, varsayılan kartın alış/satış birimi); özel fiyatlar kendi birimiyle kaydediliyor"],
    degisen: ["Fiyat kutuları geniş, virgülle yazılıyor (0,18); yanında fiyatın birimi", "Kural listesi, fiyat geçmişi, başlık ve siparişteki 'özel' ipucu doğru para birimini gösteriyor"],
    duzeltilen: [] },
  { surum: "1.480.0", tarih: "26.09.2026",
    eklenen: ["Reçetede hammadde eklerken renk eşleştirmesi geçmiş reçetelerden hatırlanıyor: isim tutmazsa daha önce bu mamul rengine bağlanan hammadde rengi seçili gelir, kırmızı 'geçmişten · kontrol edin' uyarısıyla; dokunmadan eklenebilir"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.479.0", tarih: "26.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Fiş formunda renksiz/ölçüsüz ürünün miktar kutusunun üstünde, fiş kalem tablolarında ve sipariş miktar matrisinde 'Standart' yazmıyor"] },
  { surum: "1.478.0", tarih: "26.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Alış/satış fişinde ve siparişte rengi boş kayıtlı ya da hiç varyantı olmayan renksiz üründe renk kutusu açılıp miktar girilemiyordu — artık renk sorulmuyor, miktar kutusu doğrudan açılıyor"] },
  { surum: "1.477.0", tarih: "26.09.2026",
    eklenen: ["Bir prosesin altına birden çok ara proses (sırayla tamamlanır; her birinin ürüne özel ücreti ve carisi ayrı)"],
    degisen: [
      "Ara prosesin hammaddesi normal proses gibi: stoktan düşerken rezervasyondan da düşüyor, geri alınınca rezervasyon iade ediliyor",
      "Planlamadan açılan üretimde ara prosesler baştan yerinde (önceden iş verilirken ekleniyordu)",
      "Reçetede ara proses grubu 'Ara proses' rozetiyle; o grupta ayrıca işçilik girilmiyor (çift sayılmasın)",
    ],
    duzeltilen: ["Reçetede ara proses adına hammadde bağlıyken üretimde o ad ikinci kez normal adım olarak açılıyordu"] },
  { surum: "1.476.0", tarih: "26.09.2026",
    eklenen: [
      "Sipariş kalemine proses bazlı not: 'Kesim: deriyi iyi yerinden kes', 'Temizleme: her tek poşete konacak' — bir renge birden çok not",
      "Üretim kartında not kendi prosesinin satırında, iş emrinde proses başlığının altında, atölye ekranında iş kartında; genel not kartın başında",
    ],
    degisen: ["Planlanmış (kilitli) kaleme de not eklenebiliyor; üretim notu siparişten canlı okuyor", "Sipariş kartı ve çıktısında notlar proses etiketiyle"],
    duzeltilen: [] },
  { surum: "1.475.0", tarih: "26.09.2026",
    eklenen: [
      "Finans Raporu ▸ Dönem Karşılaştırma: iki tarihteki varlık özeti grup grup, değişim ve yüzde (geçen ay sonu / 30 gün önce / geçen yıl sonu)",
      "Finans Raporu ▸ Nakit Akışı: kasa+banka başlangıcı, vadesine göre çek girişi, alacak tahsili, çek ödemesi, borç ödemesi; haftalık/aylık, birikimli nakit ve en düşük nokta",
      "Finans Raporu ▸ Maliyet Farkı: üretim başına kart maliyeti ile gerçekleşen (hammadde + işçilik), hammadde bazında miktar farkı ve reçete dışı malzeme",
    ],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.474.0", tarih: "26.09.2026",
    eklenen: [],
    degisen: ["Stok matrislerinin köşe başlığı eksene göre: renk ve beden varsa 'Renk \\ Beden', yalnız biri varsa 'Renk' ya da 'Beden', hiçbiri yoksa boş"],
    duzeltilen: ["Üretim kartındaki çıkış matrisinde de 'Standart' yazmıyor"] },
  { surum: "1.473.0", tarih: "26.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Ürün kartı özetinde bedensiz renkli üründe '2 renk × 0 beden' yerine '2 renk'"] },
  { surum: "1.472.0", tarih: "26.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Renk/beden seçilmeyen üründe yeni ürün formu matrisinde, ürün kartında ve kart fiş matrislerinde 'Standart' yazmıyor (özet: 'tek stok kalemi')"] },
  { surum: "1.471.0", tarih: "26.09.2026",
    eklenen: ["Başka malzeme tipinin rengi yazınca bulunuyor ve seçilince iki tipin ortak rengi oluyor; ortak renkler etiketli"],
    degisen: ["Hammadde açarken/ürün kartında seçilen renkler ürünün malzeme tipine bağlanıyor (genel renkler dahil)", "Renk listesinde önce bu tipin renkleri, sonra genel renkler"],
    duzeltilen: [] },
  { surum: "1.470.0", tarih: "26.09.2026",
    eklenen: ["Sipariş kalemlerine renk bazlı açıklama: eklerken yazılıyor, listede satırda düzeltiliyor; sipariş kartında ve çıktısında görünüyor"],
    degisen: ["Sipariş formunda birim fiyat ve para birimi ürün/renk satırında", "Asorti seçimi, açıklama ve yeşil 'Ekle' düğmesi tek satırda; ölçü matrisi altında", "Barkod/kamera/ses/fotoğraf paneli tıklayınca açılıyor (son tercih hatırlanıyor)"],
    duzeltilen: [] },
  { surum: "1.469.0", tarih: "26.09.2026",
    eklenen: ["Siparişte renk seçerken ürünün renk resimleri listede ve seçili rengin kutusunda görünüyor"],
    degisen: ["Siparişte renk seçimi ve '+ Renk' ile yeni model rengi pozisyonları yazdıkça daralan listeden"],
    duzeltilen: [] },
  { surum: "1.468.0", tarih: "26.09.2026",
    eklenen: [],
    degisen: ["Eski sürüm dosyaları her yayında otomatik siliniyor, son 3 sürüm kalıyor (depo şişmesin)"],
    duzeltilen: [] },
  { surum: "1.467.0", tarih: "26.09.2026",
    eklenen: ["Sipariş, reçete ve fişlerde ürün seçerken listede ürünün resmi görünüyor"],
    degisen: [],
    duzeltilen: ["Stok kartından, siparişten açılan renk / ölçü / model rengi / asortiye barkod renk kodu verilmiyordu — artık hepsine otomatik; kodsuz kalmış eski kayıtlar açılışta tamamlanıyor",
                 "Ürüne gerçek beden (ya da renk) eklenince 'Standart' sütunu (satırı) kalıyordu — üzerinde stok/hareket/bağlantı yoksa artık kalkıyor"] },
  { surum: "1.466.0", tarih: "26.09.2026",
    eklenen: [],
    degisen: ["Ürün kartında renk ekleme ve çok renkli Model Rengi oluşturmada (1./2./3. Renk) renkler yazdıkça daralan listeden seçiliyor; yeni ürün formundaki pozisyonlar da"],
    duzeltilen: [] },
  { surum: "1.465.0", tarih: "26.09.2026",
    eklenen: ["Finans Raporu'nda üretimdeki mallar (yarı mamul): açık her üretimin o ana kadar gerçekten harcanan hammaddesi + yazılan işçiliği, stoğa giren bitmiş çiftler düşülerek",
              "İşçilik ödenen / ödenmemiş ayrımı (personel ödemeleri en eski işçilik fişini kapatır)",
              "Mamul değerlemede 'Hammadde + işçilik' (varsayılan) ve 'Yalnız hammadde'; stok satırlarında hammadde ve işçilik payı"],
    degisen: ["Mamul stok değeri artık proses ücretlerini (işçilik) de içeriyor"],
    duzeltilen: [] },
  { surum: "1.464.0", tarih: "26.09.2026",
    eklenen: ["Finans Raporu ▸ Yaşlandırma: alacak ve borçların yaşa göre dağılımı (vadesi gelmemiş, 0-30, 31-60, 61-90, 91-180, 180+ gün) — ödemeler en eski kalemi kapatır (FIFO); cariye dokununca açık fişler, kaç gündür beklediği",
              "Varsayılan vade (gün) ayarı, ortalama gecikme ve en eski kalem; Excel ve yazdır",
              "Hazır şablonlar: Alacak Yaşlandırma, Borç Yaşlandırma"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.463.0", tarih: "25.09.2026",
    eklenen: ["Finans ▸ Finans Raporu: varlık özeti (kasa, banka, alacaklar, borçlar, portföydeki/tahsildeki çekler, ödenecek şahsi çekler, hammadde/yarı mamul/mamul stok değeri) ve NET VARLIK",
              "Defter seçimi (Tümü / Genel / Resmi / Genel · Resmi yan yana, fark sütunuyla), tarih itibarıyla rapor, mamul değerleme yöntemi (reçete maliyeti / satış / alış fiyatı)",
              "Sipariş raporu gibi kaydedilebilen finans raporları; hazır şablonlar: Varlık Raporu, Alacaklar ve Borçlar, Çekler ve Vadeler, Stok Değeri, Döviz Pozisyonu, Nakit Takvimi"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.462.0", tarih: "25.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Ciro fişi carilerde bulunamayan çekte 'Son İşlemi Geri Al' çalışmıyordu (\"cari hareketi bulunamadı\") ve çek kilitli kalıyordu — artık fiş yoksa çek portföye döner, kimliği farklı kalmış kopya fiş varsa o silinir"] },
  { surum: "1.461.0", tarih: "25.09.2026",
    eklenen: ["Çek satırına dokununca özet açılıyor: kimden alındı (tarih, fiş), şu an nerede (kime ciro edildi / hangi bankada / tahsil edildi), vadeye kalan gün ve adım adım yolculuk"],
    degisen: ["Çekteki 'Geçmiş' düğmesi 'Ayrıntı' oldu ve her çekte görünüyor"],
    duzeltilen: [] },
  { surum: "1.460.0", tarih: "25.09.2026",
    eklenen: ["Çek & Senet'te 'Yazdır': çek giriş bordrosu, ciro/iade/tahsile verme bordrosu, tahsil makbuzu — tutar yazıyla, imza alanları, çek fotoğrafı; PDF ve paylaşım",
              "Çek geçmişinde her işlemin kendi yazdır düğmesi"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.459.0", tarih: "25.09.2026",
    eklenen: ["Çek girişinde kur çevirici: TL çek dolar carisine $ olarak işlenebilir (Çek & Senet'te 'Cari hesabı' birimi; cari kartında çekin kendi para birimi ve tutarı)",
              "Çek listesinde 'Son İşlemi Geri Al': ciro, iade, tahsil, bankaya tahsile verme ve karşılıksız geri alınır, çek önceki durumuna döner"],
    degisen: ["Ciroda alıcı cari seçilince tutar o carinin para birimine güncel kurla çevrilmiş gelir"],
    duzeltilen: [] },
  { surum: "1.458.0", tarih: "25.09.2026",
    eklenen: ["Finans altında 'Çek & Senet' menü öğesi: çekler ayrı ekranda",
              "Cari kartında yazılı 'Pasife Al / Aktife Al' düğmesi (Ekstre Yazdır'ın yanında); pasife alınca bildirim"],
    degisen: ["'Muhasebe' menüsünün adı 'Kasa & Banka' oldu; içindeki Çek sekmesi Çek & Senet'e taşındı",
              "Kur ipuçları artık 'Muhasebe'deki kur' yerine üst şeritteki kuru gösteriyor"],
    duzeltilen: [] },
  { surum: "1.457.0", tarih: "25.09.2026",
    eklenen: [],
    degisen: ["Mamul ürün formunda Sezon ve Yıl, özel kod alanları gibi yazdıkça öneren kutular: sezon listeden seçilir, yıl için daha önce girilen yıllar önerilir",
              "Arama kutularında seçili değer varken kutuya dokununca diğer seçenekler de listelenir"],
    duzeltilen: [] },
  { surum: "1.456.0", tarih: "25.09.2026",
    eklenen: ["Tarayıcı sekmesinde uygulama simgesi görünüyor"],
    degisen: ["Uygulama simgesi yeni ND logosu oldu (ana ekran, masaüstü kısayolu, sekme)"],
    duzeltilen: [] },
  { surum: "1.455.0", tarih: "25.09.2026",
    eklenen: ["Üst menüde Depo altında ayrı 'Mamul Stok': yalnız mamuller listeleniyor, yeni ürün mamul olarak açılıyor"],
    degisen: ["'Stok' artık hammadde, yarı mamul ve hizmeti gösteriyor; içindeki 'Mamul' sekmesi kalktı",
              "Bir ürüne gidilince (sipariş, reçete…) mamul ürün 'Mamul Stok'ta, diğerleri 'Stok'ta açılıyor"],
    duzeltilen: [] },
  { surum: "1.454.0", tarih: "25.09.2026",
    eklenen: ["Özel kod alanlarında (Taban, Kalıp…) yazarken öneri: o alana diğer ürünlerde girilmiş değerler yazdıkça süzülerek listeleniyor, dokununca yazılıyor; yeni değer de yazılabiliyor"],
    degisen: [],
    duzeltilen: [] },
  { surum: "1.453.0", tarih: "25.09.2026",
    eklenen: [],
    degisen: ["Hammadde / yarı mamul kartında renkler artık tek tek düğme olarak dizilmiyor: boş arama kutusu, yazdıkça liste daralıyor; seçilen renkler altta etiket olarak duruyor (× ile çıkarılır)"],
    duzeltilen: [] },
  { surum: "1.452.0", tarih: "25.09.2026",
    eklenen: ["Ürün kartında renk eklerken yazarak arama: yazdıkça liste süzülüyor; seçilen renk hemen ekleniyor, kutu bir sonraki renk için hazır kalıyor (model rengi kombinasyonlarında da)"],
    degisen: ["Renk eklemede 'Renk seçin… + Ekle' iki adımı tek adıma indi"],
    duzeltilen: [] },
  { surum: "1.451.0", tarih: "25.09.2026",
    eklenen: ["Dar ekranda (telefonda masaüstü görünümü) üst menü tek bir 'Menü' düğmesinde toplanıyor; dokununca bütün modüller alt alta listeleniyor"],
    degisen: ["Anasayfa başlığı temanın yazı tipinde"],
    duzeltilen: ["Telefonda masaüstü görünümünde üst menü ikonları üst üste biniyordu"] },
  { surum: "1.450.0", tarih: "25.09.2026",
    eklenen: [],
    degisen: ["Stok listesindeki kategori şeritleri (Hammadde, Mamul…) koyu dolgu yerine açık renkte"],
    duzeltilen: ["Tablette üst menü sığmıyor, 'Finans' sağdaki ikonların altına giriyordu — menü artık sığmazsa kendini sıkıştırıyor (önce ikonlar, sonra yazılar gizlenir)"] },
  { surum: "1.449.0", tarih: "25.09.2026",
    eklenen: [],
    degisen: ["YENİ TASARIM: koyu yan kolon kalktı; modüller üstte yatay menüde, açık sekmeler hemen altında — ekranın tamamı içeriğe kalıyor",
              "Açık ve sade renkler: beyaz paneller, açık gri zemin, marka kırmızısı yalnız ana düğmelerde; yeni yazı tipi"],
    duzeltilen: ["Bazı renkli kenarlık ve zeminler (kategori, proses, durum rozetleri) geçersiz renk yüzünden görünmüyordu"] },
  { surum: "1.448.0", tarih: "25.09.2026",
    eklenen: [],
    degisen: ["Sayfa yenilenince (ya da yeni sürüme geçilince) ekran ana sayfaya dönmüyor: açık modül sekmeleri, bulunulan ekran ve açık ürün / üretim / sipariş pencereleri geri geliyor; veriler buluttan güncel okunuyor",
              "Açıldığı andaki bilgiyi gösteren pencereler (reçete, maliyet, fiş, ekstre, fiş taslağı) yenilemede kapanıyor — eski bilgiyi göstermesinler diye; yeniden açılınca güncel hâliyle gelir"],
    duzeltilen: [] },
  { surum: "1.447.0", tarih: "25.09.2026",
    eklenen: ["Yeni sürüme OTOMATİK GEÇİŞ: uygulama açılırken yeni sürüm yayınlanmışsa sormadan ona geçiyor; telefonda uygulama 10 dakikadan uzun arka planda kalıp yeniden açılınca da geçiyor"],
    degisen: ["Çalışırken yeni sürüm çıkarsa yarım kalan iş kaybolmasın diye otomatik geçilmiyor; üstte 'Yeni sürüm — Güncelle' şeridi çıkıyor (artık 10 dakikada bir bakılıyor)"],
    duzeltilen: ["GitHub'dan birleştirilerek yayınlanan sürümler uygulamada 'yeni sürüm' olarak görünmüyordu — artık yayın dosyası (surum.json) da okunuyor"] },
  { surum: "1.446.0", tarih: "25.09.2026",
    eklenen: ["Sipariş düzenlemede girilmiş kalemlerin ÜRÜNÜ ve RENGİ de değiştirilebiliyor (miktar ve fiyatın yanında); planlanmış ya da teslim alınmış kalemler kilitli (🔒) ve değişmiyor"],
    degisen: ["Sipariş kartında ✎ Düzenle artık yeni sipariş formunu açıyor: başlık bilgileri dolu gelir, girilmiş kalemler altta listelenir, yeni ürün de aynı formdan eklenir; 'Değişikliklerini Kaydet' ile sipariş güncellenir"],
    duzeltilen: ["Sipariş düzenleme / ürün ekleme formu tam ekran sipariş kartının ARKASINDA açılıyordu ve kartı kapatmak gerekiyordu — artık önde açılıyor"] },
  { surum: "1.445.0", tarih: "24.09.2026",
    eklenen: [],
    degisen: ["Giriş artık YALNIZ bulut hesabıyla yapılıyor: bulut girişi olmazsa eskisi gibi kayıtlı şifreyle içeri alınmıyor, giriş ekranında kalınıyor ve sebebi (şifre hatalı, hesap onaysız, bağlantı yok…) ekranda yazıyor",
              "Tanımlar > Kullanıcılar: bulut hesabı açılamazsa kullanıcı EKLENMİYOR (eskiden 'yine de yerel kaydedilsin mi?' sorulup şifre düz metin saklanıyordu); sebep pencerede gösteriliyor, form dolu kalıyor",
              "Giriş kapalıyken (yeni kurulum) kullanıcı eklemek ve İlk Kurulum: hesap önce Supabase panelinde açılıyor, uygulama aynı kullanıcı adı + şifreyle doğrulayıp kaydı ekliyor; şifre uygulamada saklanmıyor"],
    duzeltilen: ["Güvenlik: kullanıcı eklenirken ve ilk kurulumda şifre artık hiçbir durumda uygulama verisine düz metin yazılmıyor; bulut reddettiğinde kayıtlı eski şifreyle giriş de artık mümkün değil"] },
  { surum: "1.444.0", tarih: "24.09.2026",
    eklenen: [], degisen: [],
    duzeltilen: ["İç iyileştirme: giriş ekranı testlerden sürülebilir hale getirildi — kullanıcı tarafında bir değişiklik yok"] },
  { surum: "1.443.0", tarih: "24.09.2026",
    eklenen: [],
    degisen: ["Bulutla giriş yapıldığında bekleyen kayıtlar kendiliğinden gönderiliyor (şeritteki 'Yeniden giriş yapınca gönderilir' sözü artık gerçekten yerine geliyor)"],
    duzeltilen: ["Giriş yapıldığı hâlde 'Bulut oturumunuz kapandı' uyarısı ekranda kalıyordu"] },
  { surum: "1.442.0", tarih: "24.09.2026",
    eklenen: ["Sipariş düzenleme formunda 'Ürün Ekle' düğmesi: yarım kalan siparişe sonradan yeni ürün/renk eklemek için (eylem vardı ama başlıktaki yazısız + ikonundaydı)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.441.0", tarih: "24.09.2026",
    eklenen: ["Belgelerde 'Yazdır' düğmesi: sipariş, fiş, cari ekstresi ve reçete doğrudan yazıcıya gönderiliyor (önce PDF indirmeye gerek yok)"],
    degisen: ["Paylaş şeridinde PDF düğmesi artık dosya ikonuyla; yazdırma ayrı düğme"],
    duzeltilen: [] },
  { surum: "1.440.0", tarih: "24.09.2026",
    eklenen: ["Uygulama artık kurulabilir: tarayıcıda 'Uygulamayı yükle' çıkıyor, masaüstüne ve telefon ana ekranına kendi ikonuyla eklenebiliyor, adres çubuğu olmadan kendi penceresinde açılıyor"],
    degisen: [], duzeltilen: [] },
  { surum: "1.439.0", tarih: "24.09.2026",
    eklenen: ["Sipariş ekranında 'Fotoğraftan bul': barkodsuz ürünün fotoğrafı çekilip kayıtlı ürün görselleriyle eşleştiriliyor, seçilen ürün kalem alanına geliyor",
              "Depo > Okut ekranında 'Fotoğraftan bul': fotoğraftan bulunan ürünün depo durumu sorgulanıyor"],
    degisen: [], duzeltilen: [] },
  { surum: "1.438.0", tarih: "24.09.2026",
    eklenen: ["Sipariş ekranında 'Kamerayla okut': telefon kamerasıyla asorti ya da çift barkodu okutup kalem eklenebiliyor (Depo > Okut ile aynı okuyucu)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.437.0", tarih: "24.09.2026",
    eklenen: [],
    degisen: ["Sipariş, fiş ve cari ekstresi tablolarında renksiz/ölçüsüz malzemeler için 'Standart' yazısı gösterilmiyor: renk hücresi boş kalıyor, beden sütun başlığı 'Miktar' oluyor (kayıtlar değişmiyor)"],
    duzeltilen: [] },
  { surum: "1.436.0", tarih: "24.09.2026",
    eklenen: [],
    degisen: ["Cari ekstresinde tarih, fiş no, fiş tipi ve defter etiketi tek satırda toplandı; sade görünümde hareket tam olarak tek satıra iniyor, detaylı görünümde ürün tablosu altında duruyor"],
    duzeltilen: [] },
  { surum: "1.435.0", tarih: "23.09.2026",
    eklenen: ["Cari ekstresinde 'Sade görünüm': her hareket tek satırda özetleniyor (ürün tabloları yerine). Detaylı görünüm olduğu gibi duruyor, düğmeyle geçiliyor ve tercih hatırlanıyor"],
    degisen: [], duzeltilen: [] },
  { surum: "1.434.0", tarih: "23.09.2026",
    eklenen: [],
    degisen: ["İşçilik satırında açıklama metni yazılmıyor — ürün, adet, birim fiyat ve tutar zaten tabloda, proses adı fiş numarasında; ürünsüz işçilik kaydında açıklama duruyor"],
    duzeltilen: [] },
  { surum: "1.433.0", tarih: "23.09.2026",
    eklenen: ["Cari ekstresinde işçilik kayıtları 'İŞÇİLİK' rozetiyle işaretleniyor"],
    degisen: ["İşçilik satırında fiş no sade gösteriliyor ('10003-Üste-İşçilik' yerine '10003'); türü rozet, ayrıntısı açıklama söylüyor",
              "İşçilik satırında açıklama tam yazılıyor (hangi proses, kaç adet, birim ücret)"],
    duzeltilen: ["İşçilik kaydı cari ekstresinde alış fişiyle aynı görünüyordu — mal alınmış izlenimi veriyordu"] },
  { surum: "1.432.0", tarih: "23.09.2026",
    eklenen: [],
    degisen: ["Renksiz malzemelerde (yapıştırıcı, toka, kutu) fiş ve sipariş ekranında artık 'Standart' renk seçtirilmiyor — alan hiç çıkmıyor, doğrudan miktara geçiliyor",
              "Ürünün tek rengi varsa o renk kendiliğinden seçili geliyor"],
    duzeltilen: [] },
  { surum: "1.431.0", tarih: "23.09.2026",
    eklenen: ["Fiş kaydedilmeden önce ONAY adımı: hangi üründen ne kadar stok değişeceği özetleniyor; alış ve satışta da var",
              "Stokta bulunamayan kalem varsa kayıt engelleniyor (veri hatası bariyeri)"],
    degisen: ["Alış siparişindeki 'Alış Fişi Oluştur' artık cari ALIŞ fişini açıyor — satışla aynı ekran; sipariş kartındaki eski teslim formu kullanılmıyor",
              "Sipariş kartından kesilen alış fişinin numarası artık cari fiş numarası (AF-…)",
              "Fiş, kalemlerin hepsi tek para birimindeyse o para biriminde açılıyor (siparişin dövizi korunsun diye)"],
    duzeltilen: [] },
  { surum: "1.430.0", tarih: "23.09.2026",
    eklenen: [],
    degisen: ["Pencere başlığındaki Kaydet düğmesi renkli şeride uyumlu (beyaz, saydam) — iki kırmızı çakışmıyor"],
    duzeltilen: ["Pencere başlığında iki kapatma düğmesi görünüyordu (X ve Kapat); X kaldırıldı, Vazgeç formun altındaki düğmede ve Esc ile çalışmaya devam ediyor"] },
  { surum: "1.429.0", tarih: "23.09.2026",
    eklenen: [],
    degisen: [],
    duzeltilen: ["Geliştirme denetimindeki yanlış alarm giderildi (bilerek kullanılmayan değişken 'ölü kod' sanılıyordu)"] },
  { surum: "1.428.0", tarih: "23.09.2026",
    eklenen: ["'Siparişten seç' panelinde koli grubuna kaç koli ekleneceği yazılabiliyor (boş bırakılırsa hepsi)"],
    degisen: ["Hazır koliler artık tek tek değil, aynı asortidekiler TEK SATIRDA toplanarak gösteriliyor — ekranı doldurmuyor; kod kod seçmek için 'tek tek seç' ile liste açılıyor"],
    duzeltilen: [] },
  { surum: "1.427.0", tarih: "23.09.2026",
    eklenen: [],
    degisen: ["Fiş ekranındaki 'Kalem Ekle' bölümü geniş ekranda iki sütun: solda elle kalem girişi, sağda koli okutma ve siparişten ekleme — sağ taraftaki boşluk değerlendirildi; dar ekranda alt alta iniyor"],
    duzeltilen: [] },
  { surum: "1.426.0", tarih: "23.09.2026",
    eklenen: ["'Siparişten seç' panelinde siparişe ait hazır koliler barkod tarzında listelenir (kod, çift, beden dağılımı); tek tıkla ya da 'Tümünü ekle' ile eklenir"],
    degisen: ["Koli barkodu okutma ve siparişten koli seçme aynı fonksiyonu kullanıyor — biri düzelince ikisi düzelir"],
    duzeltilen: ["Bir koli, sipariş kaleminin yalnızca bir kısmını karşılasa bile o kalem 'bekleyen' listesinden TAMAMEN düşüyordu; kalan miktar artık doğru hesaplanıyor"] },
  { surum: "1.425.0", tarih: "23.09.2026",
    eklenen: [],
    degisen: ["Sipariş kartından 'Satış Fişi Oluştur' artık yalnızca satış fişini AÇAR; hazır miktar ve koli otomatik doldurma kaldırıldı — fişteki standart 'Siparişten seç' ve 'Koli okut' ile ekleniyor",
              "'Siparişten seç' artık hazır/olmayan ayrımı yapmadan siparişin tüm kalanını ekler (standart davranış)"],
    duzeltilen: [] },
  { surum: "1.424.0", tarih: "23.09.2026",
    eklenen: ["Satış fişinde koliden gelen satırlar 'koli içi miktar × koli adet' olarak gösterilir; aynı asortideki koliler tek satırda toplanır, farklı asorti ayrı satır olur"],
    degisen: ["Satış fişinin üç bölümünü (üst bilgi, Kalem Ekle, kalem tablosu) ayıran çizgiler kalınlaştırıldı"],
    duzeltilen: [] },
  { surum: "1.423.0", tarih: "23.09.2026",
    eklenen: ["Sipariş kartında 'Koliler': siparişe ait koliler, hazır / sevk edildi, hangi fişle çıktığı",
              "Satış fişinde koliler koli koli görünür (koli no, çift, beden dağılımı); tek koli fişten çıkarılabilir",
              "Paketleme: seçili kolileri 'Elle kapat — sevk edildi say' (stok değişmez, sebep kaydedilir)"],
    degisen: ["Sipariş kartından 'Satış Fişi Oluştur': siparişin hazır kolileri koli satırı olarak yüklenir; yalnız koliye girmemiş hazır miktar düz satır olur"],
    duzeltilen: ["Siparişten satışta koliler 'Hazır' kalıyor, depo 'serbest −152' gösteriyordu; artık koliler kapanıyor",
                 "Aynı beden fişte iki satırda geçince stok kartında aynı bedenin ikinci satırı açılıyordu",
                 "Siparişten açılan fişte aynı bedenleri taşıyan ikinci koli atılıyordu",
                 "Kolide duran malı koli okutmadan düz satırla satarken uyarı veriliyor"] },
  { surum: "1.422.0", tarih: "23.09.2026",
    eklenen: [],
    degisen: ["Satış artık TEK ekran: sipariş kartından, cari kartından ve Depo > Sevkiyat'tan 'Satış' deyince aynı satış fişi açılır; diğerleri yalnız köprü",
              "Sipariş kartı 'Satış Fişi Oluştur': HAZIR (üretilmiş/tedarik edilmiş) satırlar yüklü gelir, hazır yoksa kalan; hazır ürünler matrisi kartta duruyor",
              "Depo > Sevkiyat kayıt yapmaz: müşteri başına 'Satış fişini aç'; kaydedilen koliler listeden düşer"],
    duzeltilen: ["Koli barkodu kutusu telefonda Enter'a tepki vermiyordu; artık 'Koliyi ekle' düğmesi var (Depo Okut, Sevkiyat, satış fişi ortak)"] },
  { surum: "1.421.0", tarih: "23.09.2026",
    eklenen: ["Tanımlar > Sistem > Sürüm geçmişi: hangi sürümde ne eklendi, ne değişti, ne düzeltildi"],
    degisen: ["GitHub'a yayınlarken sürüm notu geçmişten otomatik alınıyor; 'yeni sürüm var' şeridi değişiklikleri gösteriyor"],
    duzeltilen: [] },
  { surum: "1.420.0", tarih: "23.09.2026",
    eklenen: ["Cari kartından açılan satış fişinde 'Koli okut': koli okutulunca müşteri seçilir, kalemler siparişe bağlı eklenir",
              "Satış fişinde 'Siparişten seç' (alışta zaten vardı)"],
    degisen: ["Depo > Sevkiyat koliler müşteriye göre gruplanıyor; her müşteri kendi satış fişini alıyor",
              "Kolinin siparişi üretim üzerinden de bulunuyor (koli › üretim › sipariş); bulunamazsa satır serbest yazılıyor"],
    duzeltilen: ["Ürün kartındaki para birimi simgesi ('₺') fişte 'Kur bulunamadı' hatasına yol açıyordu"] },
  { surum: "1.419.0", tarih: "23.09.2026",
    eklenen: [],
    degisen: ["Tanımlar yeniden düzenlendi: Firma / Ürün / Üretim · Kullanıcılar / Görünüm / Yayın · Yedek & Bulut / Bakım / Çöp",
              "Eski 'Sürüm yayınla' formu kaldırıldı (GitHub'a yayınla aynı işi yapıyor)"],
    duzeltilen: [] },
  { surum: "1.418.0", tarih: "22.09.2026", eklenen: [], degisen: [],
    duzeltilen: ["GitHub anahtarı kaybolabiliyordu; artık uygulamanın kendi deposunda kalıcı, ekranda 'kayıtlı' rozeti"] },
  { surum: "1.417.0", tarih: "22.09.2026", eklenen: [], degisen: [],
    duzeltilen: ["Telefonda GitHub'a yayınlarken dosya seçilemiyordu (seçici filtresi kaldırıldı, HTML içerikten doğrulanıyor)"] },
  { surum: "1.416.0", tarih: "22.09.2026", eklenen: [], degisen: ["Sevkiyatta siparişe bağlı olmayan koliye sipariş seçilebiliyor"], duzeltilen: [] },
  { surum: "1.415.0", tarih: "22.09.2026",
    eklenen: ["Depo > Sevkiyat: kolileri okutup depodan sevk (kamyonet ikonu)"], degisen: [], duzeltilen: [] },
  { surum: "1.414.0", tarih: "22.09.2026",
    eklenen: ["Tanımlar > GitHub'a yayınla: yeni sürüm uygulamadan yükleniyor (tek işlem)"], degisen: [], duzeltilen: [] },
  { surum: "1.413.0", tarih: "22.09.2026",
    eklenen: ["Ürün kartı > Barkodlar: her beden için etiket basma; seçili bedenler için toplu basım (kopya adetli)"], degisen: [], duzeltilen: [] },
  { surum: "1.412.0", tarih: "22.09.2026", eklenen: [], degisen: [],
    duzeltilen: ["Kamera: uygulama indirilen dosyadan açılınca doğru uyarı (https bağlantısından açılmalı)"] },
  { surum: "1.411.0", tarih: "22.09.2026",
    eklenen: ["Depo > Okut: telefon kamerasıyla barkod okutup malın depodaki durumuna bakma (stok, kolide, serbest, bekleyen siparişler)"],
    degisen: [], duzeltilen: [] },
  { surum: "1.410.0", tarih: "22.09.2026", eklenen: [], degisen: [],
    duzeltilen: ["Bu cihaza yazma hatası (depo dolu) sessiz kalıyordu; artık uyarı penceresi çıkıyor",
                 "Çöpten geri yükleme: yazma tutmazsa kayıt çöpte kalıyor (eskiden kaybolabiliyordu)"] },
  { surum: "1.409.0", tarih: "22.09.2026", eklenen: [], degisen: [],
    duzeltilen: ["Üretim işçiliği personel carisine ters yazılıyordu; artık biz personele borçlanıyoruz (Alacak)",
                 "Kâr-zarar raporu işçiliği yönden bağımsız sayıyor"] },
  { surum: "1.408.0", tarih: "22.09.2026", eklenen: [], degisen: [],
    duzeltilen: ["İnternet kesilip gelince bekleyen kayıtlar eski veriyle yazılıyor, arada girilen iş siliniyordu",
                 "Fiş penceresinin başlığındaki Kaydet / Ctrl+S eski değerlerle kaydediyordu"] },
  { surum: "1.407.0", tarih: "22.09.2026", eklenen: [], degisen: [],
    duzeltilen: ["11 işlem fonksiyonu eski veriyle çalışabiliyordu (rezervasyon, çöp, muhasebe, koli, fiş defteri)"] },
  { surum: "1.406.0", tarih: "22.09.2026", eklenen: [], degisen: [],
    duzeltilen: ["Üretim geri alınınca fişler defterde iptal edilmiyordu", "Aynı fişe çift tıklama iki kez işleyebiliyordu",
                 "Üretim sekmesinde liste bir an boş görünüyordu"] },
  { surum: "1.405.0", tarih: "21.09.2026",
    eklenen: ["Reçete şablonları (Tanımlar > Üretim)", "Modelhanede liste/katalog görünümü ve resim büyütme"], degisen: [], duzeltilen: [] },
];

// SINIR KALKTI (v1.568.0, denetim — yüksek): stok artık hareketlerin TOPLAMI (`stokMiktarlariniHesapla`). Ürün başına
// 1000 hareketten fazlası `.slice(0, SINIR)` ile atılınca en eski hareket (ör. +500 alış) stoktan fişsiz düşüyor, fark
// katmanı da onu "silinen" sayıp buluttaki hareket tablosundan SİLİYORDU. Sınır sonsuz: hiçbir hareket atılmaz.
// (`.slice(0, Infinity)` diziyi aynen döndürür; çağıran yerler değişmeden kalabildi.)
const HAREKET_GECMIS_SINIRI = Infinity;



// TASARIM TOKENLARI (ERP standardı, 20 Eylül). Ekrandaki :root ve YAZDIRMA ÇERÇEVESİ aynı
// tabloyu okuyor: iframe'de var(--erp-*) tanımsız kalırsa yazı siyaha düşer, bu yüzden
// etiketYazdir/fisYazdir de bu bloğu head'e gömüyor.
const ERP_TOKENLARI = {
  "--erp-text": "#4A3B28", "--erp-text-2": "#7A6A50", "--erp-text-3": "#9B8B72",
  "--erp-border": "#C9B99A", "--erp-border-2": "#E4D8C0",
  "--erp-panel": "#FBF6EC", "--erp-panel-2": "#F2E8D8",
  "--erp-primary": "#4E6B4E", "--erp-primary-2": "#2C4029", "--erp-info": "#3D6B8A",
  "--erp-brown": "#8A5A38", "--erp-warn": "#B85C2E", "--erp-orange": "#E1611F",
  "--erp-orange-bg": "#FCE7DA", "--erp-purple": "#6B4E8A", "--erp-danger": "#B3261E",
};
// KÖPRÜ (20 Eylül): kullanıcının erp-tokens.css'i geldi. Bizim semantik isimler ONUN
// isimlerine bağlanıyor — kod değişmeden tema değişir. Sağdaki değerler standardın paleti.
//   --erp-text/-2/-3 ve --erp-panel: aynı isim, standart doğrudan tanımlıyor.
//   border → line, border-2 → line-soft, panel-2 → head, primary → ok, warn → wait,
//   danger → void, orange → accent (tek aksiyon rengi), brown → wait (kahve vurgu).
const ERP_KOPRU = {
  "--erp-border": "var(--erp-line)", "--erp-border-2": "var(--erp-line-soft)",
  "--erp-panel-2": "var(--erp-head)",
  "--erp-primary": "var(--erp-ok)", "--erp-primary-2": "var(--erp-ok)",
  "--erp-warn": "var(--erp-wait)", "--erp-danger": "var(--erp-void)",
  "--erp-orange": "var(--erp-accent)", "--erp-orange-bg": "var(--erp-accent-tint)",
  "--erp-brown": "var(--erp-wait)", "--erp-purple": "var(--erp-info)",
  // KÖŞE YUVARLATMA (kullanıcı, 20 Eylül: iki görüntüyü karşılaştırdı, "köşe yuvarlama olsun").
  // Kodda 700+ inline değer bu dört kademeye bağlı. Standardın --erp-radius:0'ı BİLEREK
  // uygulanmıyor; fikir değişirse burası: dördünü de var(--erp-radius) yapmak yeter.
  "--erp-r-sm": "4px", "--erp-r-md": "7px", "--erp-r-lg": "11px", "--erp-r-pill": "999px",
  // Koyu bildirim kutusu zemini (tema köprüsünün kapsamadığı eski kahve tonu).
  "--erp-toast": "var(--erp-shell)",
};
// ---- YENİ TASARIM: "A" PALETİ (25 Eylül, v1.449.0) ----
// Kullanıcı: "Tasarımımız çok eski. Birkaç kere uğraştık ama olmadı. Siyah kolon hoş değil, güncel
// tasarım lazım." Üç yön gösterildi; seçim: "C'nin yerleşimi, A'nın renkleri" — yan kolon yok (üst
// menü, 110-navigasyon), açık nötr zemin, beyaz paneller, marka kırmızısı YALNIZ ana eylemde.
// Kullanıcının erp-tokens.css'i DEĞİŞTİRİLMEDİ: bu tablo onun ÜZERİNE yazan son katman. Eski
// görünüme dönmek = bu tabloyu boşaltmak.
const ERP_TEMA = {
  "--erp-font": "\"DM Sans\", system-ui, -apple-system, \"Segoe UI\", sans-serif",
  "--erp-text": "#1D2129", "--erp-text-2": "#5B6270", "--erp-text-3": "#8A919E",
  "--erp-line": "#DCE0E5", "--erp-line-soft": "#E8EBEF",
  "--erp-shell": "#FFFFFF", "--erp-shell-2": "#FDECEA", "--erp-shell-ink": "#3C4350",
  "--erp-topbar": "#FFFFFF", "--erp-page": "#F5F6F8", "--erp-panel": "#FFFFFF",
  "--erp-zebra": "#F8F9FA", "--erp-hover": "#F1F3F6", "--erp-head": "#F3F4F6",
  "--erp-accent": "#C4321A", "--erp-accent-hover": "#A92A15", "--erp-accent-press": "#8E2311", "--erp-accent-tint": "#FDECEA",
  "--erp-ok": "#2F7D4A", "--erp-ok-tint": "#E6F4EA",
  "--erp-wait": "#A15C07", "--erp-wait-tint": "#FFF4E5",
  "--erp-info": "#1C6DB5", "--erp-info-tint": "#E7F1FB",
  "--erp-idle": "#4B5260", "--erp-idle-tint": "#F1F2F5",
  "--erp-void": "#B42318", "--erp-void-tint": "#FDECEA",
  "--erp-r-sm": "5px", "--erp-r-md": "8px", "--erp-r-lg": "12px",
  // Bildirim kutusu koyu kalıyor: açık zemin üstünde okunur olmalı (menü artık beyaz).
  "--erp-toast": "#1D2129",
};
const ERP_TEMA_FONT = "@import url(\"https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap\");\n";
function erpTokenCss() {
  // Ekran: kullanıcının CSS'i + köprü + yeni tema. Yazdırma çerçevesi de aynısını gömüyor.
  // @import en başta olmalı (sonra gelen @import tarayıcıda yok sayılır).
  const blok = (t) => ":root{" + Object.entries(t).map(([k, v]) => `${k}:${v}`).join(";") + "}";
  return ERP_TEMA_FONT + ERP_TOKENS_CSS + "\n" + blok(ERP_KOPRU) + "\n" + blok(ERP_TEMA);
}
// Yalnız hex tablo (tema dosyası yoksa geriye dönüş / dışa aktarım için).
function erpTokenHexCss() {
  return ":root{" + Object.entries(ERP_TOKENLARI).map(([k, v]) => `${k}:${v}`).join(";") + "}";
}

// HEX + ALFA BİRLEŞTİRMESİ (token geçişi, 20 Eylül): kod 50 yerde `alfaEkle(renk, "14")` diye hex'e
// opaklık ekliyordu. Renk artık var(--erp-*) olunca "var(--erp-primary)14" geçersiz kalıyor
// ve zemin şeffafa düşüyordu. Bu yardımcı her ikisini de işliyor: hex'e ekler, token'ı
// color-mix ile karıştırır.
// HAMMADDE DURUM STANDARDI (v1.632.0 — kullanıcı: "Sipariş hammadde ihtiyacında stoğu bulunan ürünler, siparişi olan
// ürünler, olmayan ürünler v.s. renkleri değişsin. Bu bizim standartlarımız da olsun ve planlamanın mantığının aynısı
// olsun"). Planlama > Hammadde İhtiyacı'nın v1.2xx'ten beri kullandığı üç renk tek yere alındı; sipariş kartındaki
// Hammadde İhtiyacı ve ileride hammadde durumu gösteren her ekran BUNU kullanır:
//   yeterli — stok ihtiyacı karşılıyor (eksik yok)                            → yeşil  (--erp-primary)
//   yolda   — eksik var ama eksiğin TAMAMI alış siparişiyle sipariş edilmiş   → mavi   (--erp-info)
//   kismen  — eksiğin bir kısmı sipariş edilmiş, kalanı hâlâ sipariş yok      → turuncu (--erp-warn) + kamyon ikonu
//   eksik   — eksik var, hiç sipariş edilmemiş                                 → KIRMIZI (--erp-danger)
//   (v1.645.5 — kullanıcı: "kısmen eksik ve eksik aynı renk olmuş": ikisi de turuncuydu, yalnız kamyon ikonu ayırıyordu.
//    En acil durum — hiç sipariş yok — kırmızı; kısmen siparişte turuncu kalır.)
// "Yolda" = alış siparişine bu satış siparişi için ayrılmış, henüz teslim alınmamış miktar (hammaddeSatinAlmaDurumu).
const HAMMADDE_DURUMLARI = {
  yeterli: { ad: "Stokta var", renk: "var(--erp-primary)", aciklama: "Stok ihtiyacı karşılıyor" },
  yolda: { ad: "Siparişte (yolda)", renk: "var(--erp-info)", aciklama: "Eksiğin tamamı alış siparişiyle sipariş edilmiş, teslim bekleniyor" },
  kismen: { ad: "Kısmen siparişte", renk: "var(--erp-warn)", aciklama: "Eksiğin bir kısmı sipariş edilmiş; kalanı için sipariş yok", kamyon: true },
  eksik: { ad: "Eksik — sipariş yok", renk: "var(--erp-danger, #B3261E)", aciklama: "Stok yetmiyor ve alış siparişi verilmemiş" },
};
function hammaddeDurumu(eksik, yolda) {
  if (!(eksik > 0)) return "yeterli";
  const y = yolda || 0;
  if (eksik - y <= 0) return "yolda";
  return y > 0 ? "kismen" : "eksik";
}

// Birden çok hücrenin (bir renk satırı, bir malzeme kartı) TOPLU durumu (v1.632.1): eksik yoksa yeterli; eksiğin hepsi
// siparişteyse yolda; bir kısmı siparişte kismen; hiç sipariş yoksa eksik. Hücreler Planlama (235) satırları:
// { eksikMi, eksikMiktar, netEksik, satinAlma: { yolda } }.
function hammaddeDurumuToplu(hucreler) {
  const liste = (hucreler || []).filter(Boolean);
  const eksik = liste.reduce((t, r) => t + (r.eksikMi ? (r.eksikMiktar || 0) : 0), 0);
  if (!(eksik > 0)) return "yeterli";
  const net = liste.reduce((t, r) => t + (r.netEksik || 0), 0);
  if (!(net > 0)) return "yolda";
  const yolda = liste.reduce((t, r) => t + ((r.eksikMi && r.satinAlma && r.satinAlma.yolda) || 0), 0);
  return yolda > 0 ? "kismen" : "eksik";
}

function alfaEkle(renk, hexAlfa) {
  if (!renk || typeof renk !== "string") return renk;
  if (renk.startsWith("var(")) {
    const yuzde = Math.round((parseInt(hexAlfa, 16) / 255) * 100);
    return `color-mix(in srgb, ${renk} ${yuzde}%, transparent)`;
  }
  return renk + hexAlfa;
}

// NUMUNE ÜRETİMİ — SANAL ÜRÜN (Modelhane 3. tur, 20 Eylül).
//
// Numune, koleksiyona girmemiş bir MODEL için üretilir; ürün kartı yoktur (1. tur kararı: model
// stok ürünü değildir). Üretim modülü ise her yerde `urun.recete`, `urun.prosesUcretleri`
// okuyor. 15 okuma noktasına "ürün yoksa modelden" dalı eklemek yerine tek noktada SANAL ÜRÜN
// üretiliyor: reçete ve ad üretim siparişine kopyalanmış, buradan okunuyor.
//
// Mamul stoğuna GİRMEMESİ kendiliğinden sağlanıyor: teslim alma, stoktaki ürünü `id` ile
// bulup miktar artırır; sanal ürün stokta olmadığı için giriş yazılacak yer yok. Hammadde
// tüketimi ise reçete üzerinden normal düşer — istenen tam olarak bu.
function uretimUrunu(siparis, stok) {
  if (siparis && siparis.numuneMi) {
    return {
      id: siparis.modelId || `numune-${siparis.id}`, ad: siparis.model || "Numune",
      kategori: "Mamul", sanalNumune: true,
      recete: siparis.recete || [], prosesUcretleri: siparis.prosesUcretleri || {},
      variants: [], hareketler: [], gorseller: [], kod: siparis.modelKod || "",
    };
  }
  return (stok || []).find((p) => p.id === (siparis && siparis.urunId)) || null;
}

// HAMMADDE ALIŞ FİYATI TL (kullanıcı, 20 Eylül: "reçetede maliyet hesaplarken stok para
// birimlerini de hesapla; şu anda her şey TL gibi davranıyorsun ama USD/EUR olanları da
// toplaman lazım"). Deri çoğu zaman dolarla alınır; kartta 2,5 $ yazan fiyatı 2,5 ₺ saymak
// maliyeti 20 kat düşük gösteriyordu. Kur muhasebe ayarlarından (`muhasebe.kurlar`).
// KURU EKSİK PARA BİRİMİ (21 Eylül): kur tablosunda olmayan bir birimde fiyat olduğu gibi
// (çevrilmeden) sayılıyor — 2,5 $ → 2,5 ₺. Sessiz kalması tehlikeli: maliyet 48 kat düşük
// görünür ve kimse fark etmez. Bu yardımcı eksik birimi döndürür; ekranlar uyarı basar.
// SİMGE → KOD (kullanıcı, 21 Eylül: "kuru otomatik çekmesi lazım"). Kurlar zaten otomatik
// çekiliyordu (USD/EUR anahtarlarıyla); ama stok kartları para birimini SİMGEYLE saklıyor
// ("$", "€", "₺"). `kurlar["$"]` hiç bulunmadığı için dolar fiyatları çevrilmiyor, uyarı da
// "$, ₺ kuru girilmemiş" diyordu — TL için bile. Cari ekranındaki `PARA_KODU` eşlemesiyle aynı.
// KÂR SATIŞ FİYATINDAN (v1.583.0 — kullanıcı: "Kârı hesaplarken satış fiyatından hesapla. Maliyet 1000 TL, %30 kâr ile 1300
// olmasın; %30 kâr satış fiyatından geri gelsin"). Kâr oranı satış fiyatının yüzdesi (marj): fiyat = maliyet ÷ (1 − kâr%).
// 1000 TL, %30 → 1.428,57 TL (satışın %30'u = 428,57 kâr). %100 ve üstü tanımsız → maliyet aynen (çağıran uyarır).
function marjlaSatisFiyati(maliyet, karYuzde) {
  const k = parseFloat(karYuzde) || 0;
  // GİZLİ ≠ 0 (956, 7a ekran ölçümü D-1g): maliyet gizli (ücret / alış fiyatı bu oturuma gizli → NaN) ise önerilen satış fiyatı da gizli.
  // `!(NaN > 0)` onu 0'a çevirip maliyet yazdırmada "Toplam fiyat 0,00 ₺" basıyordu. Çağıranlar NaN'ı "gizli" yazar; kayıt düğmeleri
  // `fiyat > 0` ister (NaN yazılmaz).
  if (Number.isNaN(maliyet)) return NaN;
  if (!(maliyet > 0)) return 0;
  if (k >= 100) return maliyet;
  return maliyet / (1 - k / 100);
}

// ATÖLYE İÇİ BÖLÜM — KESİMHANE (v1.585.0). Kullanıcı: "Atölye içi kesimhanemiz var, 5 kişi çalışıyor. Ürün maliyetine
// kesim 30 ₺ giriyorum; üretimde bu tutar bir cariye alacak yazılıyor ama biz 5 kişiye MAAŞ ödüyoruz, parça başı değil.
// Carilerde hareket olmuyor, üretim carisi bizden fazla alacaklı görünüyor." Model (kullanıcı kararı):
//   • Tanımlar'da bölüm: { id, ad, prosesler: [proses adı…], personel: [{ cariId, maas }] }.
//   • Bölüme bağlı prosesin teslimi personel CARİSİNE YAZILMAZ; üretim kaydına `bolumTahakkuklari` (parça başı
//     tutar) eklenir. Ürün maliyeti değişmez (prosesUcretleri aynen); kimseye borç doğmaz.
//   • Her ay başı bölüm personeline "Maaş" alacağı (fiş MAAS-YYYY-MM-<cari kodu>); kasadan ödeme kapatır.
//   • Kâr-Zarar'da bölüm: dönem tahakkuku (ürünlere yüklenen) − maaşlar = bölümün kârı/zararı.
//   • Eski cari alacaklarına dokunulmaz (kullanıcı kararı).
function prosesBolumu(tanimlar, prosesAdi) {
  if (!prosesAdi) return null;
  return ((tanimlar && tanimlar.bolumler) || []).find((b) => (b.prosesler || []).includes(prosesAdi)) || null;
}
function bolumTahakkukKaydi(bolum, k) {
  const adet = Number(k.adet) || 0;
  const ucret = Number(k.ucret) || 0;
  return { id: uid("tah"), bolumId: bolum.id, bolumAd: bolum.ad, proses: k.proses, atamaId: k.atamaId || null, fisNo: k.fisNo || "",
    tarih: bugunYerel(), zaman: new Date().toISOString(), adet, ucret, tutar: Math.round(adet * ucret * 100) / 100,
    personelId: k.personelId || null, model: k.model || "", renk: k.renk || "" };
}
// MAAŞ + MESAİ (v1.700): mesai fişi (MESAI-YYYY-MM-<kod>, islemTipi "Mesai") maaşla aynı yolu izler — bölümün gider
// kartına, bölüm kâr/zararına ve karşılık sayımına maaş gibi girer. Tek yerde karar verilir.
// TEK FİŞ DEFTERİ FİŞLERİ DE (v1.744.31 — kullanıcı: "fişlerde maaş işledi fakat kesimhane tarafında görünüp maliyet
// çıkarmıyor"). 1.740'tan beri onaylı maaş tahakkuku sunucu fişiyle kesiliyor: numara `MAŞ-…` (mesai `MS-…`, 078
// PARA_FIS_ONEKLERI), işlem tipi gönderilmiyor; ay/kişi anahtarı `maasAnahtari`nda ("MAAS-2026-11-0007"). Bu fonksiyon
// yalnız eski `MAAS-` / `MESAI-` numarasını ve işlem tipini tanıdığı için yeni fişler Kâr-Zarar'da bölüm maaşına, aylık
// verime ("çift başı gerçek") ve bölüm gider kartına HİÇ girmiyordu (cari ekranı 200'de `MAŞ-`yi zaten tanıyordu).
function maasHareketiMi(h) {
  if (!h) return false;
  const f = String(h.fisNo || "");
  return h.islemTipi === "Maaş" || h.islemTipi === "Mesai" || /^MAAS-/.test(f) || /^MESAI-/.test(f)
    || /^MAŞ-/.test(f) || /^MS-/.test(f) || /^MAAS-/.test(String(h.maasAnahtari || ""));
}
function mesaiFisNo(ay, cari) {
  return `MESAI-${ay}-${Number(cari && cari.kod) > 0 ? String(cari.kod).padStart(4, "0") : (cari && cari.id)}`;
}
// MESAİ ÜCRETİ (v1.700, kullanıcı kararı: "maaştan saat ücreti × kat"). Saat ücreti = maaş ÷ aylık çalışma saati;
// hafta içi, Cumartesi ve Pazar saatleri kendi katıyla. Katlar ve varsayılan aylık saat Tanımlar'dan (mesaiAyar).
const MESAI_VARSAYILAN = { aylikSaat: 225, haftaIci: 1.5, cumartesi: 1.5, pazar: 2 };
function mesaiAyari(tanimlar) { return { ...MESAI_VARSAYILAN, ...((tanimlar && tanimlar.mesaiAyar) || {}) }; }
function mesaiHesapla(maas, aylikSaat, saatler, ayar) {
  const a = { ...MESAI_VARSAYILAN, ...(ayar || {}) };
  const s = Number(aylikSaat) > 0 ? Number(aylikSaat) : a.aylikSaat;
  const saatUcreti = (Number(maas) || 0) / s;
  const hi = Number(saatler && saatler.haftaIci) || 0, ct = Number(saatler && saatler.cumartesi) || 0, pz = Number(saatler && saatler.pazar) || 0;
  const tutar = saatUcreti * (hi * a.haftaIci + ct * a.cumartesi + pz * a.pazar);
  return { saatUcreti: Math.round(saatUcreti * 100) / 100, tutar: Math.round(tutar * 100) / 100 };
}
// KİŞİYE GÖRE İŞÇİLİK (v1.700, kullanıcı: "C.tipi fason personel cari gibi hareket edecek, personel seçince atölye içi
// personel gibi hareket edecek"). Teslimde işçiliğin cariye mi bölüme mi yazılacağını önce KİŞİ belirler:
//   • Fasoncu (altTip) → cariye alacak (proses bölüme bağlı olsa da);
//   • bir bölümün personel listesindeki kişi → o bölümün tahakkuku (maaşlı, cariye yazılmaz);
//   • ikisi de değilse eski kural: prosesin bölümü (Tanımlar'daki bağ).
function iscilikBolumu(tanimlar, cariler, prosesAdi, personelId) {
  const c = personelId ? (cariler || []).find((x) => x.id === personelId) : null;
  if (c && c.altTip === "Fasoncu") return null;
  if (c) {
    const b = ((tanimlar && tanimlar.bolumler) || []).find((x) => (x.personel || []).some((p) => p.cariId === c.id));
    if (b) return b;
  }
  return prosesBolumu(tanimlar, prosesAdi);
}
function maasFisNo(ay, cari) {
  return `MAAS-${ay}-${Number(cari && cari.kod) > 0 ? String(cari.kod).padStart(4, "0") : (cari && cari.id)}`;
}
// Bölümün dönem kâr/zararı. `tarihUygun(tarih)`: dönem süzgeci (rapor verir). Saf.
function bolumKarZarar(bolum, uretim, cariler, tarihUygun) {
  let tahakkuk = 0, adet = 0, maas = 0;
  (uretim || []).forEach((u) => (u.bolumTahakkuklari || []).forEach((t) => {
    if (t.bolumId !== bolum.id || !tarihUygun(t.tarih)) return;
    tahakkuk += t.tutar || 0; adet += t.adet || 0;
  }));
  const uyeler = new Set((bolum.personel || []).map((p) => p.cariId));
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!(maasHareketiMi(h))) return;
    if (!(h.bolumId === bolum.id || (!h.bolumId && uyeler.has(c.id)))) return;
    if (!tarihUygun(h.tarih)) return;
    maas += Number(h.tutar) || 0;
  }));
  return { tahakkuk, adet, maas, kar: tahakkuk - maas };
}

// BÖLÜM DÖKÜMÜ (v1.586.0 — kullanıcı: "Kesimhane'ye yap o girişleri, ne kadar verimli olduğu da görünsün").
// Girişler: bölümün tahakkuk kayıtları üretim bilgisiyle (dönem süzgeçli). Aylık: ay bazında adet/tahakkuk/maaş,
// verim = tahakkuk ÷ maaş (%100 üstü bölüm kendini çıkarıyor), çift başı gerçek maliyet = maaş ÷ adet. Saf.
// BÖLÜM ↔ GİDER KARTI (v1.587.0 — kullanıcı: "gider kartları içerisine bağlansın, kesimhane için işçilikler kesim
// işçiliği gideri olarak yazsın"). Her atölye içi bölümün "<Bölüm> işçiliği" adlı bir gider kartı var (`kart.bolumId`);
// personele tahakkuk eden maaş bu kartın hareketi, Kâr-Zarar'da Giderler altında o kart olarak görünür.
function bolumKartAdi(bolum) { return `${bolum.ad} işçiliği`; }
function bolumGiderKarti(tanimlar, bolum) {
  if (!tanimlar || !bolum) return null;
  const kartlar = tanimlar.giderKartlari || [];
  return kartlar.find((k) => k.bolumId === bolum.id) || kartlar.find((k) => kodEsit(k.ad, bolumKartAdi(bolum))) || null;
}
// Kartı olmayan bölümlere kart açar (ad "… işçiliği" olan eski kart varsa onu bağlar). Değişiklik yoksa aynı nesne döner.
function bolumKartlariniTamamla(tanimlar) {
  const bolumler = (tanimlar && tanimlar.bolumler) || [];
  if (!bolumler.length) return tanimlar;
  let kartlar = tanimlar.giderKartlari || [];
  let degisti = false;
  const gruplar = giderGelirGruplari(tanimlar);
  const grup = gruplar.find((g) => g.key === "uretim") || gruplar.find((g) => g.tur !== "gelir") || gruplar[0] || { key: "uretim", tur: "gider", tdhp: "730" };
  bolumler.forEach((b) => {
    const mevcut = kartlar.find((k) => k.bolumId === b.id);
    if (mevcut) return;
    const adli = kartlar.find((k) => kodEsit(k.ad, bolumKartAdi(b)));
    kartlar = adli
      ? kartlar.map((k) => (k === adli ? { ...k, bolumId: b.id } : k))
      : [...kartlar, sistemKaydi({ id: uid("gkart"), ad: bolumKartAdi(b), grup: grup.key, tur: grup.tur, tdhp: grup.tdhp, bolumId: b.id })];   // uygulamanın açtığı kart (013)
    degisti = true;
  });
  return degisti ? { ...tanimlar, giderKartlari: kartlar } : tanimlar;
}
// Karta bağlı bölümün maaş tahakkukları (cari hareketleri) — kart ekstresi ve Kâr-Zarar için. Eski maaş fişlerinde
// `giderKartId` yok; bölüm kimliğinden (`bolumId`) de bağlanır.
function bolumMaasHareketleri(tanimlar, cariler, kartId) {
  const kart = ((tanimlar && tanimlar.giderKartlari) || []).find((k) => k.id === kartId);
  if (!kart) return [];
  const liste = [];
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    const maasMi = maasHareketiMi(h);
    if (!maasMi) return;
    if (h.giderKartId === kartId || (kart.bolumId && h.bolumId === kart.bolumId)) liste.push({ ...h, cariUnvan: c.unvan });
  }));
  return liste;
}
// Maaş hareketinin gider kartı: hareketteki kimlik, yoksa bölümünün kartı.
function maasGiderKarti(tanimlar, h) {
  const kartlar = (tanimlar && tanimlar.giderKartlari) || [];
  return kartlar.find((k) => h.giderKartId && k.id === h.giderKartId) || kartlar.find((k) => h.bolumId && k.bolumId === h.bolumId) || null;
}

function bolumGirisleri(bolum, uretim, cariler, tarihUygun) {
  const ad = (id) => (((cariler || []).find((c) => c.id === id) || {}).unvan) || "";
  const satirlar = [];
  (uretim || []).forEach((u) => (u.bolumTahakkuklari || []).forEach((t) => {
    if (t.bolumId !== bolum.id || !tarihUygun(t.tarih)) return;
    satirlar.push({ id: t.id, tarih: t.tarih, zaman: t.zaman || "", siparisNo: u.siparisNo || "", model: t.model || u.model || "", renk: t.renk || u.renk || "",
      proses: t.proses, personel: ad(t.personelId), personelId: t.personelId || null, adet: t.adet || 0, ucret: t.ucret || 0, tutar: t.tutar || 0 });
  }));
  return satirlar.sort((a, b) => (b.zaman || b.tarih).localeCompare(a.zaman || a.tarih));
}
function bolumAylikDokum(bolum, uretim, cariler) {
  const aylar = new Map();
  const al = (ay) => { if (!aylar.has(ay)) aylar.set(ay, { ay, adet: 0, tahakkuk: 0, maas: 0 }); return aylar.get(ay); };
  (uretim || []).forEach((u) => (u.bolumTahakkuklari || []).forEach((t) => {
    if (t.bolumId !== bolum.id || !t.tarih) return;
    const k = al(String(t.tarih).slice(0, 7)); k.adet += t.adet || 0; k.tahakkuk += t.tutar || 0;
  }));
  const uyeler = new Set((bolum.personel || []).map((p) => p.cariId));
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!(maasHareketiMi(h))) return;
    if (!(h.bolumId === bolum.id || (!h.bolumId && uyeler.has(c.id)))) return;
    if (!h.tarih) return;
    // E-5 / 7a KABUL ENGELİ (17 Aralık; 1.744.943): gizli maaş (sunucu tutarı göndermedi, `gizliAlanlar` tutar — 200 `cariTutarGizliMi`)
    // 0 SAYILMAZ. Önce `Number(h.tutar) || 0` idi: ekran hücreyi "gizli" basıyordu (247 `ayGizli`) ama bu döküm ve ondan türeyen sezon
    // maliyeti / "dağıtılamayan maaş" notu gizli maaşı sıfır kabul ediyordu (240 §27.7-9). Artık ayın maaşı NaN (bilinmiyor) olur ve
    // türeyen her değer (kâr, verim, çift başı, sezon payı, dağıtılamayan) NaN / bilinmiyor taşır — sessiz sıfır yok. Bozuk (gizli DEĞİL,
    // sayıya çevrilemeyen) tutar bugünkü gibi 0 — gizli ≠ bozuk ayrımı 7b-1 kuralıyla aynı yerde (200).
    const k = al(String(h.tarih).slice(0, 7));
    if (cariTutarGizliMi(h)) { k.maas = NaN; k.maasGizli = true; return; }
    k.maas += Number(h.tutar) || 0;
  }));
  return Array.from(aylar.values()).sort((a, b) => b.ay.localeCompare(a.ay)).map((k) => ({
    ...k, kar: k.tahakkuk - k.maas,
    verim: k.maasGizli ? NaN : k.maas > 0 ? (k.tahakkuk / k.maas) * 100 : null,
    ciftMaliyeti: k.adet > 0 ? k.maas / k.adet : null,
  }));
}
// SEZON BAZINDA GERÇEK MALİYET (v1.744.32 — kullanıcı: "6 ay × 140.000 ₺ ÷ 6 aylık kesimhane adedi bize kesimhane çift başı
// gerçek maliyetini verir, bunu sezon olarak da değerlendirebiliriz … siparişi girerken sezon giriyoruz, sezonu oradan
// çıkarabiliriz; aynı anda 2 sezon üretimi de yaptığımız oluyor"). Maaş zamana bağlı, sezon işe bağlı; iki sezon aynı ay
// üretilince maaş düz bölünemez. Kural: her ay o ayın maaşı, o ay bölümün yaptığı ADEDE göre paylaştırılır —
// ay çift başı = ay maaşı ÷ ay adedi; sezonun maliyeti = Σ(o sezonun o aydaki adedi × ay çift başı).
// Sezon: tahakkukun üretimini isteyen SATIŞ siparişinin sezonu (üretim.rezervasyonSiparisId → sipariş.sezon); siparişsiz
// (depoya) üretim "(sezonsuz)". Adet yalnız bölümün KENDİ personelinin teslimleri (bölüm tahakkuku; fasona verilen iş
// carisine yazılır, bölüme sayılmaz — kullanıcı kararı, 015 iscilikBolumu). Dönemde maaşı olup adedi olmayan ayın maaşı
// hiçbir sezona dağıtılamaz → `dagitilamayan` (gizlenmez; dönem çift başına dahil, sezonlara değil). Saf.
function bolumSezonDokumu(bolum, uretim, cariler, siparisler, tarihUygun) {
  const aylar = new Map(bolumAylikDokum(bolum, uretim, cariler).map((k) => [k.ay, k]));
  const sezonlar = new Map();
  const al = (sezon) => { if (!sezonlar.has(sezon)) sezonlar.set(sezon, { sezon, adet: 0, maliyet: 0, tahakkuk: 0 }); return sezonlar.get(sezon); };
  const sipSezonu = (u) => {
    const sp = u && u.rezervasyonSiparisId ? (siparisler || []).find((x) => x.id === u.rezervasyonSiparisId) : null;
    return (sp && String(sp.sezon || "").trim()) || "(sezonsuz)";
  };
  const doneminAylari = new Set();
  (uretim || []).forEach((u) => (u.bolumTahakkuklari || []).forEach((t) => {
    if (t.bolumId !== bolum.id || !t.tarih || !tarihUygun(t.tarih)) return;
    const ay = String(t.tarih).slice(0, 7);
    doneminAylari.add(ay);
    const k = aylar.get(ay);
    const birim = k && k.adet > 0 ? k.maas / k.adet : 0;
    const s = al(sipSezonu(u));
    s.adet += t.adet || 0; s.tahakkuk += t.tutar || 0; s.maliyet += (t.adet || 0) * birim;
  }));
  // Dönemdeki maaşı olup adedi olmayan aylar (maaş tarihine göre)
  let dagitilamayan = 0;
  aylar.forEach((k) => {
    // E-5 (943): gizli maaşlı ay (NaN) adedi yoksa dağıtılamayan tutar BİLİNMİYOR olur (önce `!(NaN > 0)` ile sessizce atlanırdı).
    if (k.adet > 0 || !tarihUygun(`${k.ay}-15`)) return;
    if (k.maasGizli) { dagitilamayan = NaN; return; }
    if (!(k.maas > 0)) return;
    dagitilamayan += k.maas;
  });
  const yuvarla = (v) => Math.round(v * 100) / 100;
  const satirlar = Array.from(sezonlar.values()).map((s) => ({
    sezon: s.sezon, adet: s.adet, maliyet: yuvarla(s.maliyet), tahakkuk: yuvarla(s.tahakkuk),
    ciftMaliyeti: s.adet > 0 ? yuvarla(s.maliyet / s.adet) : null,
    receteOrtalamasi: s.adet > 0 ? yuvarla(s.tahakkuk / s.adet) : null,
  })).sort((a, b) => (a.sezon === "(sezonsuz)") - (b.sezon === "(sezonsuz)") || b.adet - a.adet);
  return { satirlar, dagitilamayan: yuvarla(dagitilamayan) };
}
// Personel bazında (dönem): adet ve tahakkuk — kim ne kadar üretti.
function bolumPersonelDokumu(girisler) {
  const h = new Map();
  (girisler || []).forEach((g) => {
    const k = g.personel || "(personel seçilmemiş)";
    if (!h.has(k)) h.set(k, { personel: k, adet: 0, tahakkuk: 0 });
    h.get(k).adet += g.adet; h.get(k).tahakkuk += g.tutar;
  });
  return Array.from(h.values()).sort((a, b) => b.adet - a.adet);
}

function alisPbKodu(urun) {
  const ham = String((urun && urun.alisParaBirimi) || "").trim();
  if (!ham || ham === "₺" || ham === "TL" || ham === "TRY") return "TRY";
  const esleme = { "$": "USD", "€": "EUR", "£": "GBP", USD: "USD", EUR: "EUR", GBP: "GBP" };
  return esleme[ham] || ham.toUpperCase();
}

function alisKuruEksik(urun, kurlar) {
  if (!urun || !(parseFloat(urun.alisFiyati) > 0)) return null;
  const pb = alisPbKodu(urun);
  if (pb === "TRY") return null;
  return (kurlar || {})[pb] ? null : pb;
}

function alisFiyatiTL(urun, kurlar) {
  if (!urun) return 0;
  const tutar = parseFloat(urun.alisFiyati) || 0;
  const pb = alisPbKodu(urun);
  if (pb === "TRY") return tutar;
  const kur = (kurlar || {})[pb];
  return kur ? tutar * kur : tutar;
}

// BULUT HATASINI İNSAN DİLİNE ÇEVİR (21 Eylül). Kullanıcı ekranında ham JSON gördü:
// `Supabase 401: {"code":"42501", ... "GRANT ... TO anon" ... permission denied for table muhasebe}`
// ve kasayı ya da sıfırlamayı suçladı. Oysa 42501 + "anon" = istek OTURUM JETONU OLMADAN gitti:
// rls-kimlik.sql anonim yazmayı bilerek kapatıyor. Veride sorun yok, giriş yok.
// Ham metin altta küçük punto kalıyor (destek için), üstte ne yapılacağı yazıyor.
function bulutHatasiAciklamasi(hata) {
  const h = String(hata || "");
  // KURAL REDDİ (v1.744.0, F2): sunucunun veri kuralı (KRnnn) — yetki ya da bağlantı sorunu DEĞİL; tekrar denemek sonucu değiştirmez.
  if (/\[KR\d{3}\]/.test(h)) {
    return "Sunucu bu değişikliği veri kuralı gereği reddetti (yetki ya da bağlantı sorunu değil). Kendiliğinden yeniden gönderilmez; \"İnceleme gerekiyor\" şeridinden bakın.";
  }
  if (/42501/.test(h) && /\banon\b/.test(h)) {
    return "Bu cihaz buluta GİRİŞ YAPMADAN yazmaya çalıştı (oturum yok ya da süresi doldu). Veride sorun yok. Çıkış yapıp bulut hesabınızla yeniden girin, sonra \"Yeniden dene\".";
  }
  if (/42501/.test(h)) {
    return "Veritabanı bu tabloya yazma izni vermiyor. Supabase'de rls-kimlik.sql yeniden çalıştırılmalı (tablo sıfırlandıysa yetkiler de sıfırlanır).";
  }
  if (/42P01/.test(h) || /does not exist/.test(h)) {
    return "Bu tablo veritabanında yok. Sıfırlamadan sonra ilgili kurulum SQL'i çalıştırılmalı.";
  }
  if (/Failed to fetch|NetworkError/i.test(h)) {
    return "İnternet bağlantısı yok ya da buluta ulaşılamıyor. Bağlantı gelince \"Yeniden dene\".";
  }
  return null;
}


// HAMMADDE BİRİM FİYATI — RENK VE BOY DAHİL (kullanıcı, 21 Eylül: "boy olan fiyatları maliyet
// çekmiyor"). Boylu malzemelerin (fermuar, bağcık, fort bombe 1 mm…) alış fiyatı ürün kartında
// DEĞİL, `fiyatKurallari`nda boy/renk kuralı olarak duruyor; maliyet yalnız `alisFiyati`na baktığı
// için 0 çıkıyordu. Fişlerin kullandığı `fiyatBul` kullanılıyor — ekranda ne kesilirse maliyet de
// onu görür. Kural yoksa kart fiyatına düşer.
// Döner: { kendiFiyat, pb, tl, kaynak } — kendi biriminde fiyat, birim kodu, TL karşılığı.
//
// SON ALIŞ ÖNCE (v1.499.0, 077-alis-ortalama): `baglam` ({ cariler, stok, kurGecmisi }; stok: ürün kimliği için, v1.744.83) verilirse önce son 3 ayın
// alış ortalaması, yoksa eski son alış (USD ile bugüne taşınmış); alış hiç yoksa aşağıdaki kural/kart.
// `baglam` verilmeyen çağrı eskisi gibi çalışır.
function hammaddeBirimFiyati(hammadde, renk, beden, kurlar, baglam) {
  if (!hammadde) return { kendiFiyat: 0, pb: "TRY", tl: 0, kaynak: "yok" };
  const alis = baglam ? sonAlisMaliyeti(hammadde, renk, beden, kurlar, baglam) : null;
  if (alis) return alis;
  let bulunan = null;
  try { bulunan = fiyatBul(hammadde, renk || null, beden || null, "", "Alış", []); } catch (e) { bulunan = null; }
  const kuralVar = bulunan && bulunan.kaynak && bulunan.kaynak !== "Genel" && parseFloat(bulunan.fiyat) > 0;
  const kendiFiyat = kuralVar ? parseFloat(bulunan.fiyat) : (parseFloat(hammadde.alisFiyati) || 0);
  const pb = kuralVar ? alisPbKodu({ alisParaBirimi: bulunan.paraBirimi }) : alisPbKodu(hammadde);
  const kur = pb === "TRY" ? 1 : parseFloat((kurlar || {})[pb]) || 0;
  // KUR YOKSA TL BİLİNMİYOR (v1.639.0, denetim): 12 $ "12 ₺" sayılıp maliyete giriyor, "Maliyet OK" onaylanabiliyordu.
  // `tl: 0` + `kurEksik` — 156 zaten "kuru girilmemiş" uyarısı veriyor.
  const kurEksik = pb !== "TRY" && !kur;
  return { kendiFiyat, pb, tl: kur ? kendiFiyat * kur : 0, kurEksik, kaynak: kuralVar ? bulunan.kaynak : "Kart" };
}
