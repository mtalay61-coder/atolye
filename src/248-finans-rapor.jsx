// ================= FİNANS RAPORU — VARLIK / YÜKÜMLÜLÜK (25 Eylül, v1.463.0) =================
//
// Kullanıcı: "Finans raporu ekleyelim. Birden fazla rapor yapabileceğimiz, sipariş raporu gibi
// istediklerimizi kaydederiz. Varlık raporu örnek olarak: alacaklarımız, borçlarımız, hammadde stok
// mali değeri, mamul stok değeri, portföydeki çekler toplamı, yazılan çekler toplamı… çok detaylı.
// 2 defter için ayrı filtreleyerek rapor şablonu yapalım. Büyük uygulamalardan da esinlen."
//
// TASARIM (büyük ERP'lerin bilanço / varlık-kaynak raporundan):
//   • Her para kalemi TEK SATIR: bir kasa, bir banka hesabı, bir carinin bir para birimindeki
//     bakiyesi, bir çek, bir stok varyantı. Satırlar sipariş raporunun motoruna (`RaporSekmesi`)
//     veriliyor — süzgeç, gruplama, sıralama, Excel, yazdırma ve KAYITLI RAPORLAR hazır; ikinci bir
//     rapor mantığı yazılmadı. Hazır şablonlar (Varlık Raporu, Alacak/Borç, Çek vadeleri, Stok
//     değeri, Döviz pozisyonu, Nakit takvimi) kullanıcı raporu gibi açılıp değiştirilebiliyor.
//   • Üstte BİLANÇO ÖZETİ: varlıklar / yükümlülükler grup toplamları ve NET VARLIK (özkaynak
//     karşılığı). "Genel · Resmi yan yana" seçilince iki defter ve farkı aynı tabloda.
//   • DEFTER: cari ve kasa/banka hareketleri kendi defterinde ("Muhasebe" = ikisine de,
//     `defterKapsar`). Çek, doğduğu giriş hareketinin defterinde. STOK DEFTERSİZ: mal fiziksel ve
//     tek — stok hareketleri defter taşımıyor; her iki defterde de aynı stok görünür (ekranda yazılı).
//   • TARİH İTİBARIYLA: bakiyeler o güne kadarki hareketlerden; çek durumu geçmiş satırları o güne
//     kadar oynatılarak bulunuyor (geri alma satırları da durum değiştirdiği için doğru sonuç).
//   • TL KARŞILIĞI güncel kurla (`muhasebe.kurlar`); kuru olmayan birim toplamlara girmiyor ve
//     satırda "kur yok" yazıyor — sessizce 1:1 saymak raporu yanıltırdı (bkz. alisKuruEksik dersi).
//   • İŞARETLİ "Net Etki (TL)": varlık +, yükümlülük −, bilgi satırı 0. Bu sütunu toplayan her
//     rapor (hangi süzgeçle olursa olsun) doğrudan NET VARLIĞI verir.

const FINANS_RAPOR_ALANLARI = [
  { anahtar: "taraf", ad: "Taraf", tip: "metin", secenekler: ["Varlık", "Yükümlülük", "Bilgi"] },
  { anahtar: "grup", ad: "Grup", tip: "metin", secenekler: ["Hazır Değerler", "Ticari Alacaklar", "Alınan Çekler", "Stoklar", "Ticari Borçlar", "Verilen Çekler", "Ciro Edilen Çekler (risk)"] },
  { anahtar: "kalem", ad: "Kalem", tip: "metin" },
  { anahtar: "ad", ad: "Hesap / Cari / Ürün", tip: "metin" },
  { anahtar: "ayrinti", ad: "Ayrıntı", tip: "metin" },
  { anahtar: "defter", ad: "Defter", tip: "metin", secenekler: ["Tümü", "Genel", "Resmi"] },
  { anahtar: "paraBirimi", ad: "P.B.", tip: "metin", secenekler: ["TRY", "USD", "EUR"] },
  { anahtar: "tutar", ad: "Tutar", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "tlKarsiligi", ad: "TL Karşılığı", tip: "para" },
  // ALACAK / BORÇ AYRI SÜTUN (v1.517.0 — kullanıcı: "alacak ve borç ayrı sütunlara girilmesi gerekir, + ve − olarak;
  // altta toplarken bunları hesaba katarak toplaması gerek: 300 bin alacak, 250 bin borç → 50 bin net alacak").
  // "TL Karşılığı" işaretsizdi; alacakla borcu aynı sütunda TOPLUYORDU (567.938 alacak + 901.889 borç = 1.469.827).
  // Alacak (TL) +, Borç (TL) − yazılır; "Net Etki (TL)" ikisinin toplamı = net alacak (+) / net borç (−).
  // Kendi para biriminde İŞARETLİ bakiye: alacak +, borç −. "Tutar" işaretsiz — toplandığında alacakla borcu ekliyordu.
  { anahtar: "bakiye", ad: "Bakiye (+alacak / −borç)", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "alacakTl", ad: "Alacak (TL)", tip: "para" },
  { anahtar: "borcTl", ad: "Borç (TL)", tip: "para" },
  { anahtar: "netEtki", ad: "Net Etki (TL)", tip: "para" },
  { anahtar: "miktar", ad: "Miktar", tip: "sayi" },
  { anahtar: "birimDeger", ad: "Birim Değer (TL)", tip: "para", toplanmaz: true },
  { anahtar: "vade", ad: "Vade", tip: "tarih" },
  { anahtar: "vadeAy", ad: "Vade Ayı", tip: "metin" },
  { anahtar: "vadeDurumu", ad: "Vade Durumu", tip: "metin", secenekler: ["Vadesi geçmiş", "0-30 gün", "31-60 gün", "61-90 gün", "90+ gün"] },
  { anahtar: "sonHareket", ad: "Son Hareket", tip: "tarih" },
  // YAŞLANDIRMA (v1.464.0) — yalnız cari satırlarında dolu; carinin kendi para biriminde.
  { anahtar: "yasVadesiGelmemis", ad: "Vadesi gelmemiş", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "yas0_30", ad: "0-30 gün", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "yas31_60", ad: "31-60 gün", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "yas61_90", ad: "61-90 gün", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "yas91_180", ad: "91-180 gün", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "yas180", ad: "180+ gün", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "vadesiGecen", ad: "Vadesi geçen", tip: "para", paraBirimiAlani: "paraBirimi" },
  { anahtar: "ortalamaGecikme", ad: "Ort. gecikme (gün)", tip: "sayi", toplanmaz: true },
  { anahtar: "enEskiGun", ad: "En eski (gün)", tip: "sayi", toplanmaz: true },
  // MALİYET AYRIMI (v1.465.0) — stok satırlarında: değerin hammadde ve işçilik payı; üretimdeki
  // mallarda işçiliğin ödenen / ödenmemiş kısmı.
  { anahtar: "hammaddeDegeri", ad: "Hammadde payı", tip: "para" },
  { anahtar: "iscilikDegeri", ad: "İşçilik payı", tip: "para" },
  { anahtar: "iscilikOdenen", ad: "İşçilik ödenen", tip: "para" },
  { anahtar: "iscilikOdenmemis", ad: "İşçilik ödenmemiş", tip: "para" },
  // Üretimdeki malda: harcananın stoğa giren bitmiş çiftlere geçen kısmı (değer = hammadde + işçilik − bu).
  { anahtar: "aktarilan", ad: "Mamule aktarılan", tip: "para" },
  { anahtar: "not", ad: "Not", tip: "metin" },
];

// 7b-1 (17 Aralık, M7b1-fk): bakiyesi GİZLİ cari (kapsamında maskeli hareket var) alacak mı borç mu bilinmez → ne Ticari Alacaklar'a ne
// Borçlar'a konur (konsaydı yön de rakam da uydurulmuş olurdu); kendi grubunda, "Gizli" tarafta durur. Gizli satır yoksa grup oluşmaz.
const FINANS_GIZLI_CARI_GRUBU = "Ticari Alacak / Borç (gizli)";
const FINANS_GRUP_SIRASI = ["Hazır Değerler", "Ticari Alacaklar", "Alınan Çekler", "Stoklar", "Ticari Borçlar", "Verilen Çekler", "Ciro Edilen Çekler (risk)", FINANS_GIZLI_CARI_GRUBU];
// 7b-1: rapor motoru (245 `raporDegerYaz`) "(" ile başlayan metni olduğu gibi yazar ("(karışık p.b.)" gibi); gizli hücre böyle taşınır.
const FINANS_GIZLI_HUCRE = `(${GIZLI_HUCRE})`;
// 7b-1: ürün kartının alış / satış fiyatı gizli mi (7-0b-1 maskeli ürün okuması; değer yok VE işaretli).
function finansKartFiyatGizliMi(urun, alan) {
  if (!urun || (urun[alan] !== undefined && urun[alan] !== null)) return false;
  const g = gizliAlanKumesi(urun);
  const db = alan === "satisFiyati" ? "satis_fiyati" : "alis_fiyati";
  return g.has(alan) || g.has(db) || g.has(`ek.${alan}`);
}

// HAZIR ŞABLONLAR. Kayıtlı rapor biçiminde (245-rapor `kaydet` ile aynı alanlar); kimlikleri sabit.
// Kullanıcı birini değiştirip kaydederse aynı kimlikle `tanimlar.raporlar`a yazılır ve onunki
// geçerli olur. Silinen hazır şablon yeniden görünür — hazırlar kod ile gelir, veri değildir.
const FINANS_HAZIR_RAPORLAR = [
  { id: "hazir-finans-varlik", ad: "Varlık Raporu", tanim: {
    // Yalnız işaretli Net Etki: TL karşılığı sütununun toplamı varlıkla borcu toplardı.
    sutunlar: ["taraf", "grup", "kalem", "netEtki"], gruplar: ["taraf", "grup", "kalem"],
    suzgecler: [], siralama: { alan: "taraf", yon: "artan" } } },
  { id: "hazir-finans-alacak-borc", ad: "Alacaklar ve Borçlar", tanim: {
    // v1.517.0: Alacak (+) ve Borç (−) ayrı sütunda, Net Etki toplamı net alacak/borcu verir. Sıralama nete göre:
    // önce alacaklar (büyükten), sonra borçlar. Bakiye carinin kendi para biriminde, işaretli (döviz satırı için).
    sutunlar: ["kalem", "ad", "defter", "paraBirimi", "bakiye", "alacakTl", "borcTl", "netEtki", "sonHareket"], gruplar: [],
    suzgecler: [{ alan: "grup", islem: "icerir", deger: "Ticari" }], siralama: { alan: "netEtki", yon: "azalan" } } },
  // YAŞLANDIRMA ŞABLONLARI (v1.464.0): ayrıntılı ekran "Yaşlandırma" görünümünde; bunlar Excel ve
  // kendi süzgeçlerini kurmak isteyenler için aynı sayılar.
  { id: "hazir-finans-alacak-yas", ad: "Alacak Yaşlandırma", tanim: {
    sutunlar: ["ad", "paraBirimi", "tutar", "yasVadesiGelmemis", "yas0_30", "yas31_60", "yas61_90", "yas91_180", "yas180", "ortalamaGecikme"], gruplar: [],
    suzgecler: [{ alan: "grup", islem: "esit", deger: "Ticari Alacaklar" }], siralama: { alan: "tutar", yon: "azalan" } } },
  { id: "hazir-finans-borc-yas", ad: "Borç Yaşlandırma", tanim: {
    sutunlar: ["ad", "paraBirimi", "tutar", "yasVadesiGelmemis", "yas0_30", "yas31_60", "yas61_90", "yas91_180", "yas180", "ortalamaGecikme"], gruplar: [],
    suzgecler: [{ alan: "grup", islem: "esit", deger: "Ticari Borçlar" }], siralama: { alan: "tutar", yon: "azalan" } } },
  { id: "hazir-finans-cekler", ad: "Çekler ve Vadeler", tanim: {
    sutunlar: ["kalem", "ad", "ayrinti", "vade", "vadeDurumu", "paraBirimi", "tutar", "tlKarsiligi"], gruplar: [],
    suzgecler: [{ alan: "grup", islem: "icerir", deger: "Çek" }], siralama: { alan: "vade", yon: "artan" } } },
  { id: "hazir-finans-stok", ad: "Stok Değeri", tanim: {
    sutunlar: ["kalem", "ad", "miktar", "hammaddeDegeri", "iscilikDegeri", "iscilikOdenmemis", "aktarilan", "tlKarsiligi"], gruplar: ["kalem", "ad"],
    suzgecler: [{ alan: "grup", islem: "esit", deger: "Stoklar" }], siralama: { alan: "tlKarsiligi", yon: "azalan" } } },
  { id: "hazir-finans-doviz", ad: "Döviz Pozisyonu", tanim: {
    sutunlar: ["paraBirimi", "taraf", "tutar", "tlKarsiligi", "netEtki"], gruplar: ["paraBirimi", "taraf"],
    suzgecler: [{ alan: "grup", islem: "farkli", deger: "Stoklar" }], siralama: { alan: "paraBirimi", yon: "artan" } } },
  { id: "hazir-finans-nakit-takvimi", ad: "Nakit Takvimi (çek vadeleri)", tanim: {
    sutunlar: ["vadeAy", "taraf", "kalem", "netEtki"], gruplar: ["vadeAy", "taraf", "kalem"],
    suzgecler: [{ alan: "grup", islem: "icerir", deger: "Çek" }, { alan: "taraf", islem: "farkli", deger: "Bilgi" }], siralama: { alan: "vadeAy", yon: "artan" } } },
].map((r) => ({ ...r, modul: "finans", kapsam: "ortak", sahip: null, hazir: true,
  tanim: { kolonAramalari: {}, matris: false, sutunAyarlari: {}, ...r.tanim } }));

// Tarih karşılaştırması gün düzeyinde ("2026-09-25" ya da ISO zaman damgası).
function finansGun(t) { return String(t || "").slice(0, 10); }

function finansVadeDurumu(vade, bugun) {
  if (!vade) return { vadeDurumu: "", vadeAy: "" };
  const gun = (t) => Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10));
  const fark = Math.round((gun(finansGun(vade)) - gun(bugun)) / 86400000);
  const vadeDurumu = fark < 0 ? "Vadesi geçmiş" : fark <= 30 ? "0-30 gün" : fark <= 60 ? "31-60 gün" : fark <= 90 ? "61-90 gün" : "90+ gün";
  return { vadeDurumu, vadeAy: finansGun(vade).slice(0, 7) };
}

// MAMULÜN BİRİM DEĞERİ (v1.465.0 — kullanıcı: "şu an için olan stok, yarı mamul, mamul tüm değerler
// göstersin"; işçilik dahil). Yöntemler:
//   "maliyet"  — hammadde + işçilik (VARSAYILAN): reçetedeki hammaddeler güncel alış fiyatıyla +
//                ürün kartındaki proses ücretleri + ara proses ücretleri (maliyet ekranının işçiliği).
//                Genel gider GİRMEZ: stok değeri üretim maliyetidir, idari gider dönem gideridir.
//   "hammadde" — yalnız reçete hammaddesi (v1.463 davranışı)
//   "satis" / "alis" — kart fiyatları
// Reçete satırı ürün kartındaki kuralla eşleşiyor (mamul rengi + "Tüm Bedenler" ya da o beden).
function finansIscilikBirim(urun, araProsesler) {
  let t = Object.values((urun && urun.prosesUcretleri) || {}).reduce((x, u) => x + (parseFloat(u) || 0), 0);
  araProsesCiftleri(urun).map(([, id]) => id).forEach((apId) => {   // v1.477.0: proses başına birden çok
    if (!apId) return;
    const ap = (araProsesler || []).find((x) => x.id === apId);
    const u = (urun.araProsesUcretleri || {})[apId] != null ? urun.araProsesUcretleri[apId] : (ap ? ap.ucret : 0);
    t += parseFloat(u) || 0;
  });
  return t;
}

// `baglam` (v1.499.0): { cariler, stok, kurGecmisi, bugun } — hammadde fiyatı önce son alışlardan (077-alis-ortalama).
function finansMamulBirimDegeri(urun, renk, beden, yontem, stok, kurlar, araProsesler, baglam) {
  if (yontem === "satis" || yontem === "alis") {
    // 7b-1 (17 Aralık, M7b1-fk): gizli kart fiyatı "fiyat yok — değer 0" sayılmaz; değer gizli.
    if (finansKartFiyatGizliMi(urun, yontem === "satis" ? "satisFiyati" : "alisFiyati")) return { tl: NaN, hammadde: null, iscilik: null, kurYok: null, fiyatsiz: false, gizli: true };
    const fiyat = parseFloat(yontem === "satis" ? urun.satisFiyati : urun.alisFiyati) || 0;
    const pb = alisPbKodu({ alisParaBirimi: yontem === "satis" ? urun.satisParaBirimi : urun.alisParaBirimi });
    const kur = pb === "TRY" ? 1 : parseFloat((kurlar || {})[pb]) || 0;
    return { tl: kur ? fiyat * kur : 0, hammadde: null, iscilik: null, kurYok: !kur && fiyat > 0 ? pb : null, fiyatsiz: !(fiyat > 0) };
  }
  const satirlar = (urun.recete || []).filter((r) => stokAnahtarNrm(r.mamulRenk) === stokAnahtarNrm(renk)
    && (!r.mamulBeden || r.mamulBeden === "Tüm Bedenler" || stokAnahtarNrm(r.mamulBeden) === stokAnahtarNrm(beden)));
  let hammadde = 0; let kurYok = null; let gizli = false;
  satirlar.forEach((r) => {
    const hm = (stok || []).find((p) => p.id === r.hammaddeUrunId);
    if (!hm) return;
    const bf = hammaddeBirimFiyati(hm, r.renk, r.beden, kurlar, baglam);
    // 7b-1 (17 Aralık, M7b1-fk): son alış fiyatı gizli (077) → mamulün değeri gizli; NaN toplamı zincirle taşır.
    if (bf.gizli) gizli = true;
    if (bf.pb !== "TRY" && !(parseFloat((kurlar || {})[bf.pb]) > 0)) kurYok = bf.pb;
    hammadde += (parseFloat(r.miktar) || 0) * bf.tl;
  });
  // 7a (955): işçilik ücreti bu oturuma gizliyse (sunucu M11 — ürün ücret alanları işaretli) işçilik 0 sayılmaz: değer gizli (NaN), "işçilik
  // yok" notu yazılmaz. Tanımlar ara proses ücreti gizliliği ürün ücretiyle aynı yetkiye bağlı (ucret.gor): ürün işareti yeter.
  const iscilikGizli = yontem !== "hammadde" && urunUcretGizliMi(urun);
  const iscilik = yontem === "hammadde" ? 0 : (iscilikGizli ? NaN : finansIscilikBirim(urun, araProsesler));
  const tl = hammadde + iscilik;
  if (iscilikGizli) return { tl: NaN, hammadde: gizli ? NaN : hammadde, iscilik: NaN, kurYok, fiyatsiz: false, iscilikYok: false, gizli: true };
  if (gizli) return { tl: NaN, hammadde: NaN, iscilik, kurYok, fiyatsiz: false, iscilikYok: yontem !== "hammadde" && !(iscilik > 0), gizli: true };
  return { tl, hammadde, iscilik, kurYok, fiyatsiz: !(tl > 0), iscilikYok: yontem !== "hammadde" && !(iscilik > 0) };
}

// ---- ÜRETİMDEKİ MALLAR — GERÇEKLEŞEN MALİYET (v1.465.0) -----------------------------------------
//
// Kullanıcı: "Ödenen ve ödenmeyen işçilik olarak ayırmak lazım. Örnek: mamulün yarısı üretildi ve
// stok değeri 1000 TL oldu; toplam değeri 1500 olması gerekirken üretimde o kadar hammadde ve
// işçilik üretti. Bunu 1000 TL olarak hesaplar. Gerçekleşen o anki durumu göstermesi gerekir."
//
// Açık her üretim için DEĞER = gerçekten harcanan − bitmiş mala aktarılan:
//   • Hammadde: üretime bağlı (`uretimId`) stok hareketlerinin NET çıkışı (teslimde düşülen reçete
//     malzemesi, ek malzeme, eksi iade) × güncel birim fiyat. Hareketlerde fiyat yok (fiş fiyatsız
//     yazılıyor); stok değerlemesiyle aynı fiyat kullanılıyor ki iki taraf tutsun.
//   • İşçilik: üretime bağlı "-İşçilik" cari fişlerinin tutarı (personele yazılan, tahakkuk).
//   • Aktarılan: bu üretimden stoğa GİREN mamul çiftleri × mamulün birim maliyeti (hammadde+işçilik)
//     — o çiftler artık "Mamul" satırında sayılıyor; iki kez sayılmasın. Negatife düşmez.
// Tamamlanmış üretim listede yok (kalan fark bitmiş malın içinde). Numune de dahil (stoğa girmez).
//
// ÖDENEN / ÖDENMEMİŞ İŞÇİLİK: personel carisinde ödemeler EN ESKİ işçilik fişini kapatır (FIFO,
// `cariYaslandirma` — yaşlandırmayla aynı kural). Açık kalan işçilik fişleri ödenmemiş kısım; o
// tutar zaten "Personel borcu" olarak Ticari Borçlar'da duruyor (yükümlülük), burada bilgi olarak.
function finansUretimDegerleri({ uretim, stok, cariler, kurlar, kurGecmisi, tarih, araProsesler } = {}) {
  const bugun = tarih || bugunYerel();
  const bugunMu = !tarih || tarih >= bugunYerel();
  const kurTablosu = kurlar || {};
  const maliyetBaglami = { cariler, stok, kurGecmisi, bugun };
  const yuv = (x) => Math.round((x || 0) * 100) / 100;
  // Ödenmemiş işçilik: işçilik hareketi kimliği → açık kalan (personel carisinin borç yaşlandırması).
  const odenmemis = new Map();
  (cariler || []).forEach((c) => {
    if (!(c.hareketler || []).some((h) => /-İşçilik$/.test(h.fisNo || ""))) return;
    cariYaslandirma(c, { defter: "Tümü", tarih: bugun }).forEach((y) => {
      // 7b-1 (17 Aralık, M7b1-fk): personel bakiyesi gizliyse o birimdeki işçiliğin ödenmemiş kısmı bilinmez → NaN (0 değil).
      if (y.gizli) {
        (c.hareketler || []).filter((h) => (h.paraBirimi || "TRY") === y.pb && /-İşçilik$/.test(h.fisNo || "")).forEach((h) => odenmemis.set(h.id, NaN));
        return;
      }
      if (y.yon !== "borc") return;
      y.acikKalemler.forEach((k) => odenmemis.set(k.id, k.kalan));
    });
  });
  const iscilikHareketleri = new Map();   // uretimId → [{tutar, odenmemis}]
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!h.uretimId || !/-İşçilik$/.test(h.fisNo || "") || finansGun(h.tarih) > bugun) return;
    const liste = iscilikHareketleri.get(h.uretimId) || [];
    // 7b-1 (17 Aralık, M7b1-fk): gizli işçilik tutarı NaN taşınır (eskiden `h.tutar || 0` → 0 işçilik).
    const od = odenmemis.get(h.id);
    liste.push({ tutar: cariTutarGizliMi(h) ? NaN : Math.abs(h.tutar || 0), odenmemis: Number.isNaN(od) ? NaN : (od || 0), personel: c.unvan });
    iscilikHareketleri.set(h.uretimId, liste);
  }));
  const sonuc = [];
  (uretim || []).forEach((u) => {
    if (!u) return;
    // «Eksikle kapandı» da süren iş (yarı mamul) değildir: kapanmış üretimde kalan değer fire / hurda ve ustadaki malzemedir.
    if (bugunMu && uretimKapaliMi(u)) return;
    const urun = (stok || []).find((p) => p.id === u.urunId) || null;
    let hammadde = 0; let kurYok = null; let girenCift = 0; let aktarilan = 0; let sonHareket = "";
    let hammaddeGizli = false;   // 7b-1: gizli alış fiyatı (077) ya da gizli mamul değeri bu üretimin değerini hesaplanamaz kılar
    (stok || []).forEach((p) => (p.hareketler || []).forEach((h) => {
      if (h.uretimId !== u.id || finansGun(h.tarih) > bugun) return;
      if (finansGun(h.tarih) > sonHareket) sonHareket = finansGun(h.tarih);
      if (urun && p.id === urun.id) {
        // Bu üretimden stoğa giren bitmiş çift: maliyeti mamul satırına geçti.
        const m = Number(h.miktar) || 0;
        girenCift += m;
        const d = finansMamulBirimDegeri(urun, h.renk, h.beden, "maliyet", stok, kurTablosu, araProsesler, maliyetBaglami);
        if (d.gizli) hammaddeGizli = true;
        aktarilan += m * d.tl;
        return;
      }
      const bf = hammaddeBirimFiyati(p, h.renk, h.beden, kurTablosu, maliyetBaglami);
      if (bf.gizli) hammaddeGizli = true;
      if (bf.pb !== "TRY" && !(parseFloat(kurTablosu[bf.pb]) > 0) && bf.kendiFiyat > 0) kurYok = bf.pb;
      hammadde += -(Number(h.miktar) || 0) * bf.tl;
    }));
    const isc = iscilikHareketleri.get(u.id) || [];
    const iscilik = isc.reduce((t, x) => t + x.tutar, 0);
    const iscilikOdenmemis = isc.reduce((t, x) => t + x.odenmemis, 0);
    // 7b-1 (17 Aralık, M7b1-fk): gizli kalem varsa "harcanmamış / değeri sıfır" diye ELENMEZ (bilinmiyor); satır gizli değerle kalır.
    const iscilikGizli = Number.isNaN(iscilik) || Number.isNaN(iscilikOdenmemis);
    const gizli = hammaddeGizli || iscilikGizli;
    if (!gizli && !(Math.abs(hammadde) > 0.004 || iscilik > 0.004)) return;   // henüz hiçbir şey harcanmamış
    // BÜTÜN ÇİFTLERİ STOĞA GİRMİŞ iş açık değil (aşaması henüz "Tamamlandı"ya çekilmemiş ya da geçmiş
    // tarihte bitmiş olabilir): kalan fark bitmiş malın içinde. Değeri sıfıra inen iş de listelenmez.
    const toplamAdet = (u.bedenMiktarlari || []).reduce((t, b) => t + (Number(b.miktar) || 0), 0) || Number(u.adet) || 0;
    if (toplamAdet > 0 && girenCift >= toplamAdet) return;
    const deger = Math.max(0, hammadde + iscilik - aktarilan);
    if (gizli) {
      sonuc.push({
        uretim: u, urunAd: (urun && urun.ad) || u.model || "?", renk: u.renk || "", toplamAdet, girenCift: stokYuvarla(girenCift),
        hammadde: hammaddeGizli ? NaN : yuv(hammadde), iscilik: iscilikGizli ? NaN : yuv(iscilik),
        iscilikOdenmemis: iscilikGizli ? NaN : yuv(iscilikOdenmemis), iscilikOdenen: iscilikGizli ? NaN : yuv(iscilik - iscilikOdenmemis),
        aktarilan: NaN, deger: NaN, kurYok, sonHareket, gizli: true,
        personeller: [...new Set(isc.map((x) => x.personel))],
      });
      return;
    }
    if (deger <= 0.004) return;
    sonuc.push({
      uretim: u, urunAd: (urun && urun.ad) || u.model || "?", renk: u.renk || "", toplamAdet, girenCift: stokYuvarla(girenCift),
      hammadde: yuv(hammadde), iscilik: yuv(iscilik), iscilikOdenmemis: yuv(iscilikOdenmemis), iscilikOdenen: yuv(iscilik - iscilikOdenmemis),
      aktarilan: yuv(Math.min(aktarilan, hammadde + iscilik)), deger: yuv(deger), kurYok, sonHareket,
      personeller: [...new Set(isc.map((x) => x.personel))],
    });
  });
  return sonuc;
}

// ---- ALACAK / BORÇ YAŞLANDIRMA (26 Eylül, v1.464.0) ----------------------------------------------
//
// Kullanıcı: "Alacak yaşlandırma yapalım."
//
// Büyük muhasebe programlarının yöntemi — FIFO KAPATMA: carinin karşı yöndeki hareketleri
// (tahsilat, iade, çek girişi…) EN ESKİ açık kalemden başlayarak kapatır; geriye kalan kalemler
// açık kalemdir ve her biri kendi yaşıyla dilime girer. Toplam bakiye yalnız "ne kadar" der;
// yaşlandırma "ne kadarı ne zamandan beri ödenmiyor" sorusunu cevaplar.
//
//   • Para birimi başına ayrı: dolar tahsilatı TL faturayı kapatmaz (bakiye de PB bazında).
//   • Yön bakiyeden: + bakiye (cari bize borçlu) → açık kalemler Borç hareketleri (satış…);
//     − bakiye (biz borçluyuz) → açık kalemler Alacak hareketleri (alış…). Aynı fonksiyon borç
//     yaşlandırmasını da veriyor.
//   • Yaşın başlangıcı: hareketin VADESİ, yoksa tarih + `varsayilanVade` gün. Vade tarihi rapor
//     gününden sonraysa "vadesi gelmemiş"; değilse geçen gün sayısıyla dilim.
//   • Defter ve tarih itibarıyla: finans raporuyla aynı kural (`defterKapsar`, tarih ≤ gün).
const YAS_DILIMLERI = [
  { anahtar: "yasVadesiGelmemis", ad: "Vadesi gelmemiş" },
  { anahtar: "yas0_30", ad: "0-30 gün", ust: 30 },
  { anahtar: "yas31_60", ad: "31-60 gün", ust: 60 },
  { anahtar: "yas61_90", ad: "61-90 gün", ust: 90 },
  { anahtar: "yas91_180", ad: "91-180 gün", ust: 180 },
  { anahtar: "yas180", ad: "180+ gün", ust: Infinity },
];

function finansGunFarki(a, b) {
  const gun = (t) => Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10));
  return Math.round((gun(finansGun(a)) - gun(finansGun(b))) / 86400000);
}
function finansGunEkle(t, n) {
  const d = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10) + (n || 0)));
  return d.toISOString().slice(0, 10);
}

function cariYaslandirma(cari, { defter = "Tümü", tarih, varsayilanVade = 0 } = {}) {
  const bugun = tarih || bugunYerel();
  const hareketler = cariDefterHareketleri((cari && cari.hareketler) || [], defter)
    .filter((h) => finansGun(h.tarih) && finansGun(h.tarih) <= bugun)
    .sort((a, b) => finansGun(a.tarih).localeCompare(finansGun(b.tarih)) || String(a.zaman || "").localeCompare(String(b.zaman || "")));
  const pbler = [...new Set(hareketler.map((h) => h.paraBirimi || "TRY"))];
  const yuv = (x) => Math.round(x * 100) / 100;
  return pbler.map((pb) => {
    const liste = hareketler.filter((h) => (h.paraBirimi || "TRY") === pb);
    // 7b-1 (17 Aralık, M7b1-fk): bu birimde tek bir gizli hareket varsa bakiye, yönü, açık kalemleri ve dilimleri bilinmez (240 S-2:
    // kısmi toplam gizli tutarı farkla ele verir). Eskiden `h.tutar || 0` gizliyi 0 sayıp FIFO'yu yanlış kapatıyordu. Gizli kayıt: yon
    // "gizli", sayılar NaN (gösterim "gizli" yazar), açık kalem yok.
    if (liste.some(cariTutarGizliMi)) {
      return { pb, bakiye: NaN, yon: "gizli", gizli: true, acikKalemler: [], kovalar: Object.fromEntries(YAS_DILIMLERI.map((d) => [d.anahtar, NaN])),
        ortalamaGecikme: null, enEskiGun: null, vadesiGecen: NaN };
    }
    const borc = liste.filter((h) => h.yon === "Borç");
    const alacak = liste.filter((h) => h.yon !== "Borç");
    const toplamBorc = borc.reduce((t, h) => t + (h.tutar || 0), 0);
    const toplamAlacak = alacak.reduce((t, h) => t + (h.tutar || 0), 0);
    const bakiye = yuv(toplamBorc - toplamAlacak);
    const yon = bakiye > 0 ? "alacak" : bakiye < 0 ? "borc" : "kapali";
    // Açık kalemler: bakiye yönündeki hareketler, karşı yöndeki toplam en eskiden düşülerek.
    const kalemler = yon === "alacak" ? borc : yon === "borc" ? alacak : [];
    let kapatan = yon === "alacak" ? toplamAlacak : toplamBorc;
    const acik = [];
    kalemler.forEach((h) => {
      const t = h.tutar || 0;
      const dusen = Math.min(t, kapatan);
      kapatan -= dusen;
      const kalan = yuv(t - dusen);
      if (kalan <= 0.004) return;
      const vade = h.vade ? finansGun(h.vade) : finansGunEkle(finansGun(h.tarih), varsayilanVade);
      const gecikme = finansGunFarki(bugun, vade);      // + = vadesi geçen gün
      acik.push({ id: h.id, tarih: finansGun(h.tarih), vade, fisNo: h.fisNo || "", aciklama: h.aciklama || h.islemTipi || "",
        tutar: t, kalan, gun: gecikme, kismen: dusen > 0.004 });
    });
    const kovalar = Object.fromEntries(YAS_DILIMLERI.map((d) => [d.anahtar, 0]));
    acik.forEach((k) => {
      const d = k.gun < 0 ? YAS_DILIMLERI[0] : YAS_DILIMLERI.slice(1).find((x) => k.gun <= x.ust);
      kovalar[d.anahtar] = yuv(kovalar[d.anahtar] + k.kalan);
    });
    const vadesiGecen = acik.filter((k) => k.gun >= 0);
    const gecenToplam = vadesiGecen.reduce((t, k) => t + k.kalan, 0);
    return {
      pb, bakiye, yon, acikKalemler: acik, kovalar,
      // Ağırlıklı ortalama gecikme: vadesi geçen tutarın ortalama kaç gündür beklediği.
      ortalamaGecikme: gecenToplam > 0 ? Math.round(vadesiGecen.reduce((t, k) => t + k.kalan * k.gun, 0) / gecenToplam) : 0,
      enEskiGun: acik.length ? Math.max(...acik.map((k) => k.gun)) : null,
      vadesiGecen: yuv(gecenToplam),
    };
  }).filter((x) => x.yon !== "kapali");
}

// ANA FONKSİYON — düz satırlar. `defter`: "Tümü" | "Genel" | "Resmi"; `tarih`: "YYYY-AA-GG"
// (boşsa bugün). `mamulDegerleme`: "maliyet" | "satis" | "alis".
function finansRaporSatirlari({ cariler, muhasebe, stok, uretim, araProsesler, kurlar, defter = "Tümü", tarih, mamulDegerleme = "maliyet", varsayilanVade = 0 } = {}) {
  const bugun = tarih || bugunYerel();
  const bugunMu = !tarih || tarih >= bugunYerel();
  const kurTablosu = kurlar || (muhasebe && muhasebe.kurlar) || {};
  // Hammadde fiyatı önce son alışlardan (v1.499.0); rapor tarihi itibarıyla — sonraki alışlar sayılmaz.
  const maliyetBaglami = { cariler, stok, kurGecmisi: muhasebe && muhasebe.kurGecmisi, bugun };
  const tl = (tutar, pb) => {
    if ((pb || "TRY") === "TRY") return { tl: tutar, kurYok: null };
    const kur = parseFloat(kurTablosu[pb]);
    return kur > 0 ? { tl: Math.round(tutar * kur * 100) / 100, kurYok: null } : { tl: null, kurYok: pb };
  };
  const yuv = (x) => Math.round((x || 0) * 100) / 100;
  const defterEtiketi = defter === "Tümü" ? "Tümü" : defter;
  const satirlar = [];
  const ekle = (s) => {
    // 7b-1 (17 Aralık, M7b1-fk): tutarı hesaplanamayan (kapsamında gizli kayıt olan) satır. Para hücreleri "(gizli)" — 0 / boş değil;
    // kur çevrimi yapılmaz, "kur yok" sayılmaz. Yönü gizli cari ("Gizli" taraf) alacak ve borç sütunlarının ikisinde de gizli.
    if (s.gizli) {
      const G = FINANS_GIZLI_HUCRE;
      const yon = s.taraf === "Varlık" ? 1 : s.taraf === "Yükümlülük" ? -1 : s.taraf === "Bilgi" ? 0 : null;
      const nanGizli = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v === "number" && Number.isNaN(v) ? G : v]));
      satirlar.push({
        defter: defterEtiketi, ayrinti: "", vade: "", vadeAy: "", vadeDurumu: "", sonHareket: "", miktar: null, birimDeger: null,
        ...nanGizli,
        tutar: G, tlKarsiligi: G, netEtki: yon === 0 ? 0 : G, bakiye: yon === 0 ? null : G,
        alacakTl: yon === 1 || yon === null ? G : null, borcTl: yon === -1 || yon === null ? G : null,
        not: [s.not, `tutar ${GIZLI_HUCRE} — bu satırın girdiği toplamlar ${GIZLI_HUCRE}`].filter(Boolean).join(" · "),
      });
      return;
    }
    const cevrim = s.tlKarsiligi !== undefined ? { tl: s.tlKarsiligi, kurYok: s.kurYok || null } : tl(s.tutar, s.paraBirimi);
    const isaret = s.taraf === "Varlık" ? 1 : s.taraf === "Yükümlülük" ? -1 : 0;
    satirlar.push({
      defter: defterEtiketi, ayrinti: "", vade: "", vadeAy: "", vadeDurumu: "", sonHareket: "", miktar: null, birimDeger: null,
      ...s,
      tutar: yuv(s.tutar),
      tlKarsiligi: cevrim.tl == null ? null : yuv(cevrim.tl),
      netEtki: cevrim.tl == null ? 0 : yuv(cevrim.tl * isaret),
      // Varlık → Alacak (+), yükümlülük → Borç (−); bilgi satırı ikisine de girmez. Kuru olmayan satır boş.
      bakiye: isaret === 0 ? null : yuv((s.tutar || 0) * isaret),
      alacakTl: cevrim.tl == null || isaret !== 1 ? null : yuv(cevrim.tl),
      borcTl: cevrim.tl == null || isaret !== -1 ? null : yuv(-cevrim.tl),
      not: [s.not, cevrim.kurYok ? `${cevrim.kurYok} kuru yok — toplamlara girmedi` : ""].filter(Boolean).join(" · "),
    });
  };
  const kapsar = (d) => defterKapsar(d, defter);

  // ---- HAZIR DEĞERLER: kasa ve banka ----
  [["kasalar", "Kasa"], ["bankalar", "Banka"]].forEach(([anahtar, kalem]) => {
    ((muhasebe && muhasebe[anahtar]) || []).forEach((h) => {
      const hareketler = (h.hareketler || []).filter((x) => kapsar(x.defter) && finansGun(x.tarih) <= bugun);
      // 7b-1 (17 Aralık, M7b1-fk): maskeli kasa / banka hareketi (tutar yok, gizli işaretli) bakiyeyi hesaplanamaz kılar — 0 sayılmaz.
      if (hareketler.some((x) => alanGizliMi(x, "tutar"))) {
        ekle({ taraf: "Varlık", grup: "Hazır Değerler", kalem, ad: h.ad, ayrinti: h.banka || "", paraBirimi: h.paraBirimi || "TRY", gizli: true,
          sonHareket: hareketler.reduce((m, x) => (finansGun(x.tarih) > m ? finansGun(x.tarih) : m), "") });
        return;
      }
      const bakiye = hareketler.reduce((t, x) => t + (x.yon === "Giriş" ? (x.tutar || 0) : -(x.tutar || 0)), 0);
      if (Math.abs(bakiye) < 0.005 && h.pasif) return;
      ekle({ taraf: "Varlık", grup: "Hazır Değerler", kalem, ad: h.ad, ayrinti: h.banka || "", paraBirimi: h.paraBirimi || "TRY", tutar: bakiye,
        sonHareket: hareketler.reduce((m, x) => (finansGun(x.tarih) > m ? finansGun(x.tarih) : m), ""),
        not: bakiye < 0 ? "eksi bakiye" : "" });
    });
  });

  // ---- CARİLER: para birimi başına bakiye. + alacak (varlık), − borç (yükümlülük) ----
  // Cari tipine göre kalem: müşteriye verilen avans da "alacak", tedarikçinin bize borcu da.
  (cariler || []).forEach((c) => {
    // Son hareket PB başına; bakiye ve yaş dilimleri yaşlandırmadan (aynı süzgeç, aynı toplam).
    const pbSon = {};
    (c.hareketler || []).filter((h) => kapsar(h.defter) && finansGun(h.tarih) <= bugun).forEach((h) => {
      const pb = h.paraBirimi || "TRY";
      if (finansGun(h.tarih) > (pbSon[pb] || "")) pbSon[pb] = finansGun(h.tarih);
    });
    cariYaslandirma(c, { defter, tarih: bugun, varsayilanVade }).forEach((y) => {
      const tip = c.tip || "Müşteri";
      // 7b-1 (17 Aralık, M7b1-fk): bakiyesi gizli cari — yönü de bilinmediği için ayrı grupta, "Gizli" tarafta (net varlık gizli olur).
      if (y.gizli) {
        ekle({ taraf: "Gizli", grup: FINANS_GIZLI_CARI_GRUBU, kalem: `${tip} bakiyesi`, gizli: true,
          ad: c.unvan, ayrinti: tip + (c.pasif ? " · pasif" : ""), paraBirimi: y.pb, sonHareket: pbSon[y.pb] || "",
          ...y.kovalar, vadesiGecen: NaN, ortalamaGecikme: null, enEskiGun: null });
        return;
      }
      const alacak = y.yon === "alacak";
      ekle({
        taraf: alacak ? "Varlık" : "Yükümlülük",
        grup: alacak ? "Ticari Alacaklar" : "Ticari Borçlar",
        kalem: `${tip} ${alacak ? "alacağı" : "borcu"}`,
        ad: c.unvan, ayrinti: tip + (c.pasif ? " · pasif" : ""), paraBirimi: y.pb, tutar: Math.abs(y.bakiye), sonHareket: pbSon[y.pb] || "",
        ...y.kovalar, vadesiGecen: y.vadesiGecen, ortalamaGecikme: y.ortalamaGecikme, enEskiGun: y.enEskiGun,
      });
    });
  });

  // ---- ÇEKLER — durum o tarihe kadarki geçmişten ----
  const tumHareketler = new Map();
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => tumHareketler.set(h.id, { cari: c, h })));
  ((muhasebe && muhasebe.cekler) || []).forEach((cek) => {
    const giris = cek.hareketId ? tumHareketler.get(cek.hareketId) : null;
    // Carisiz çekte giriş hareketi yok: çekin kendi defteri (v1.539) — yoksa Genel (v1.639.0, denetim).
    const girisDefteri = (giris && giris.h.defter) || cek.defter || "Genel";
    if (!kapsar(girisDefteri)) return;
    const girisTarihi = finansGun((giris && giris.h.tarih) || cek.tarih || ((cek.gecmis || [])[0] || {}).tarih || "");
    if (girisTarihi && girisTarihi > bugun) return;
    const durum = finansCekDurumu(cek, bugun, bugunMu);
    const verilen = (cek.tip || "Alınan") === "Verilen";
    const cari = (cariler || []).find((c) => c.id === cek.cariId);
    const ortak = {
      ad: `${cek.cekNo || "numarasız"}${cek.banka ? ` · ${cek.banka}` : ""}`,
      ayrinti: cari ? cari.unvan : "", paraBirimi: cek.paraBirimi || "TRY", tutar: cek.tutar || 0, vade: cek.vadeTarihi || "",
      ...finansVadeDurumu(cek.vadeTarihi, bugun),
      // 7b-1 (17 Aralık, M7b1-fk): maskeli çekin tutarı yok → satır gizli (eskiden `cek.tutar || 0` → 0 tutarlı çek).
      ...(alanGizliMi(cek, "tutar") ? { gizli: true } : {}),
    };
    if (!verilen) {
      if (durum === "Portföyde") ekle({ ...ortak, taraf: "Varlık", grup: "Alınan Çekler", kalem: "Portföydeki çek" });
      else if (durum === "Tahsilde") ekle({ ...ortak, taraf: "Varlık", grup: "Alınan Çekler", kalem: "Bankada tahsildeki çek", not: cek.tahsilBankaAd || "" });
      else if (durum === "Karşılıksız") ekle({ ...ortak, taraf: "Varlık", grup: "Alınan Çekler", kalem: "Karşılıksız (şüpheli) çek" });
      // CİRO RİSKİ (nazım hesap): ciro ettiğimiz çek vadesinde ödenmezse bize döner. Vadesi
      // geçmemiş cirolu çek bilgi olarak listelenir, net varlığa girmez.
      else if (durum === "Ciro Edildi" && (!cek.vadeTarihi || finansGun(cek.vadeTarihi) >= bugun)) {
        const son = [...cekEtkinGecmis(cek)].reverse().find((g) => g.yeniDurum === "Ciro Edildi");
        ekle({ ...ortak, taraf: "Bilgi", grup: "Ciro Edilen Çekler (risk)", kalem: "Ciro edilen, vadesi gelmemiş", not: son && son.cariAd ? `→ ${son.cariAd}` : "" });
      }
    } else if (durum === "Portföyde" || durum === "Tahsilde") {
      // Şahsi çek "Portföyde" = verildi, henüz ödenmedi: vadesinde hesaptan çıkacak BORÇ.
      ekle({ ...ortak, taraf: "Yükümlülük", grup: "Verilen Çekler", kalem: "Ödenecek şahsi çek" });
    }
  });

  // ---- STOKLAR — defter taşımıyor, her defterde aynı ----
  (stok || []).forEach((p) => {
    if (!p || p.kategori === "Hizmet") return;
    const mamul = p.kategori === "Mamul";
    const miktarlar = new Map();
    if ((p.hareketler || []).length) {
      p.hareketler.filter((h) => finansGun(h.tarih) <= bugun).forEach((h) => {
        const k = `${stokAnahtarNrm(h.renk)}|${stokAnahtarNrm(h.beden)}`;
        miktarlar.set(k, (miktarlar.get(k) || 0) + (Number(h.miktar) || 0));
      });
    } else if (bugunMu) {
      (p.variants || []).forEach((v) => {
        const k = `${stokAnahtarNrm(v.renk)}|${stokAnahtarNrm(v.beden)}`;
        miktarlar.set(k, (miktarlar.get(k) || 0) + (Number(v.miktar) || 0));
      });
    }
    // ÜRÜN BAŞINA TEK SATIR (v1.688.4 — kullanıcı: "taban da renk beden olmasına gerek yok"): değer renk/beden başına
    // hesaplanır (fiyat ve maliyet renge göre değişebiliyor) ama tek satırda toplanır; birim değer = toplam ÷ miktar.
    const top = { miktar: 0, deger: 0, kurYok: null, fiyatsiz: false, iscilikYok: false, eksi: false, hammaddeDegeri: 0, iscilikDegeri: 0, payVar: false, gizli: false };
    miktarlar.forEach((miktar, k) => {
      miktar = stokYuvarla(miktar);
      if (Math.abs(miktar) < 0.0005) return;
      const [renk, beden] = k.split("|");
      let birim = 0; let kurYok = null; let fiyatsiz = false; let pay = null; let iscilikYok = false;
      if (mamul) {
        const d = finansMamulBirimDegeri(p, renk, beden, mamulDegerleme, stok, kurTablosu, araProsesler, maliyetBaglami);
        birim = d.tl; kurYok = d.kurYok; fiyatsiz = d.fiyatsiz; iscilikYok = d.iscilikYok;
        if (d.gizli) top.gizli = true;   // 7b-1: gizli fiyat — değer gizli, "fiyat yok" sayılmaz
        if (d.hammadde != null) pay = { hammaddeDegeri: miktar * d.hammadde, iscilikDegeri: miktar * d.iscilik };
      } else {
        const bf = hammaddeBirimFiyati(p, renk, beden, kurTablosu, maliyetBaglami);
        // 7b-1 (17 Aralık, M7b1-fk): son alış fiyatı gizli (077) → değer gizli; "fiyat/maliyet yok — değer 0" notu yazılmaz.
        if (bf.gizli) top.gizli = true;
        birim = bf.tl; fiyatsiz = !bf.gizli && !(bf.kendiFiyat > 0);
        if (bf.pb !== "TRY" && !(parseFloat(kurTablosu[bf.pb]) > 0) && bf.kendiFiyat > 0) kurYok = bf.pb;
      }
      top.miktar += miktar;
      if (miktar < 0) top.eksi = true;
      if (kurYok) top.kurYok = top.kurYok || kurYok;
      else top.deger += miktar * birim;
      if (fiyatsiz) top.fiyatsiz = true;
      if (iscilikYok) top.iscilikYok = true;
      if (pay) { top.payVar = true; top.hammaddeDegeri += pay.hammaddeDegeri; top.iscilikDegeri += pay.iscilikDegeri; }
      else if (!mamul && !kurYok) { top.payVar = true; top.hammaddeDegeri += miktar * birim; }
    });
    const miktar = stokYuvarla(top.miktar);
    if (Math.abs(miktar) < 0.0005 && miktarlar.size === 0) return;
    if (Math.abs(miktar) < 0.0005 && Math.abs(top.deger) < 0.005) return;
    if (top.gizli) {
      ekle({ taraf: "Varlık", grup: "Stoklar", kalem: p.kategori || "Hammadde", ad: p.ad, gizli: true,
        ayrinti: `${miktar.toLocaleString("tr-TR")} ${p.birim || ""}`.trim(), paraBirimi: "TRY", miktar, birimDeger: NaN,
        not: top.eksi ? "eksi stok" : "" });
      return;
    }
    const deger = top.kurYok ? null : top.deger;
    ekle({
      taraf: "Varlık", grup: "Stoklar", kalem: p.kategori || "Hammadde", ad: p.ad,
      ayrinti: `${miktar.toLocaleString("tr-TR")} ${p.birim || ""}`.trim(),
      paraBirimi: "TRY", tutar: deger || 0, tlKarsiligi: deger, kurYok: top.kurYok, miktar, birimDeger: top.kurYok || !miktar ? null : yuv(top.deger / miktar),
      ...(top.payVar ? { hammaddeDegeri: yuv(top.hammaddeDegeri), iscilikDegeri: yuv(top.iscilikDegeri) } : {}),
      not: [top.fiyatsiz ? "fiyat/maliyet yok — değer 0" : "", top.iscilikYok && !top.fiyatsiz ? "proses ücreti yok — işçilik 0" : "", top.eksi ? "eksi stok" : ""].filter(Boolean).join(" · "),
    });
  });

  // ---- ÜRETİMDEKİ MALLAR (yarı mamul) — gerçekleşen maliyet, deftersiz (stok gibi) ----
  finansUretimDegerleri({ uretim, stok, cariler, kurlar: kurTablosu, kurGecmisi: muhasebe && muhasebe.kurGecmisi, tarih: bugun, araProsesler }).forEach((w) => {
    // 7b-1 (17 Aralık, M7b1-fk): gizli fiyat / işçilik içeren üretim — değer gizli; bilinen pay (ör. hammadde) yine görünür.
    if (w.gizli) {
      ekle({
        taraf: "Varlık", grup: "Stoklar", kalem: "Üretimdeki mal (yarı mamul)", gizli: true,
        ad: `Üretim ${w.uretim.siparisNo || ""} · ${w.urunAd}`.trim(),
        ayrinti: [w.renk, w.toplamAdet ? `${w.girenCift}/${w.toplamAdet} çift stoğa girdi` : "", w.uretim.asama || ""].filter(Boolean).join(" · "),
        paraBirimi: "TRY", miktar: w.toplamAdet ? stokYuvarla(w.toplamAdet - w.girenCift) : null,
        hammaddeDegeri: w.hammadde, iscilikDegeri: w.iscilik, iscilikOdenen: w.iscilikOdenen, iscilikOdenmemis: w.iscilikOdenmemis, aktarilan: w.aktarilan,
        sonHareket: w.sonHareket,
      });
      return;
    }
    ekle({
      taraf: "Varlık", grup: "Stoklar", kalem: "Üretimdeki mal (yarı mamul)",
      ad: `Üretim ${w.uretim.siparisNo || ""} · ${w.urunAd}`.trim(),
      ayrinti: [w.renk, w.toplamAdet ? `${w.girenCift}/${w.toplamAdet} çift stoğa girdi` : "", w.uretim.asama || ""].filter(Boolean).join(" · "),
      paraBirimi: "TRY", tutar: w.kurYok ? 0 : w.deger, tlKarsiligi: w.kurYok ? null : w.deger, kurYok: w.kurYok,
      miktar: w.toplamAdet ? stokYuvarla(w.toplamAdet - w.girenCift) : null,
      hammaddeDegeri: w.hammadde, iscilikDegeri: w.iscilik, iscilikOdenen: w.iscilikOdenen, iscilikOdenmemis: w.iscilikOdenmemis, aktarilan: w.aktarilan,
      sonHareket: w.sonHareket,
      not: [w.aktarilan > 0 ? `bitmiş mala aktarılan ${w.aktarilan.toLocaleString("tr-TR")} ₺ düşüldü` : "",
        w.iscilikOdenmemis > 0 ? `ödenmemiş işçilik ${w.iscilikOdenmemis.toLocaleString("tr-TR")} ₺ (${w.personeller.join(", ")}) — personel borcunda` : ""].filter(Boolean).join(" · "),
    });
  });

  return satirlar;
}

// Çekin verilen günkü durumu: geçmiş satırları o güne kadar oynatılıyor (geri alma satırları da
// durum değiştirdiği için doğru sonuç); bugün için kayıttaki durum esas.
function finansCekDurumu(cek, bugun, bugunMu) {
  let durum = "Portföyde";
  (cek.gecmis || []).forEach((g) => { if (!g.tarih || finansGun(g.tarih) <= bugun) durum = g.yeniDurum || durum; });
  return bugunMu ? (cek.durum || durum) : durum;
}

// ---- DÖNEM KARŞILAŞTIRMASI (26 Eylül, v1.475.0) --------------------------------------------------
//
// Kullanıcı (finans raporu eklemelerinden seçti): "dönem karşılaştırma". Büyük programların
// "karşılaştırmalı bilanço"su: aynı varlık özeti İKİ TARİHTE, grup grup, fark ve yüzde. Her iki taraf
// `finansRaporSatirlari`ndan — tarih itibarıyla kuralları (hareket ≤ gün, çek geçmişi oynatma) aynen.
// SINIR: fiyat ve kur GÜNCEL (geçmiş fiyat tutulmuyor): stok farkı MİKTAR değişimini gösterir, fiyat
// değişimini değil. Ekranda yazılı.
function finansDonemKarsilastir({ tarihA, tarihB, ...ortak } = {}) {
  const a = finansOzet(finansRaporSatirlari({ ...ortak, tarih: tarihA }));
  const b = finansOzet(finansRaporSatirlari({ ...ortak, tarih: tarihB }));
  const yuv = (x) => Math.round(x * 100) / 100;
  const gruplar = FINANS_GRUP_SIRASI.filter((g) => a.gruplar[g] || b.gruplar[g]).map((g) => {
    const va = a.gruplar[g] ? a.gruplar[g].toplam : 0;
    const vb = b.gruplar[g] ? b.gruplar[g].toplam : 0;
    // 7b-1 (17 Aralık, M7b1-fk): taraflardan biri gizliyse (NaN) değişim yüzdesi de gizli — "—" (hesaplanmadı) değil.
    const yuzde = Number.isNaN(va) || Number.isNaN(vb) ? NaN : va ? Math.round(((vb - va) / Math.abs(va)) * 1000) / 10 : null;
    return { grup: g, taraf: (a.gruplar[g] || b.gruplar[g]).taraf, a: va, b: vb, fark: yuv(vb - va), yuzde };
  });
  const toplamlar = ["varlik", "yukumluluk", "net"].map((k) => ({ anahtar: k, a: a[k], b: b[k], fark: yuv(b[k] - a[k]),
    yuzde: Number.isNaN(a[k]) || Number.isNaN(b[k]) ? NaN : a[k] ? Math.round(((b[k] - a[k]) / Math.abs(a[k])) * 1000) / 10 : null }));
  return { a, b, gruplar, toplamlar };
}

// ---- NAKİT AKIŞ PROJEKSİYONU (26 Eylül, v1.475.0) ------------------------------------------------
//
// "Önümüzdeki haftalarda/aylarda kasaya ne girecek, ne çıkacak, nakit nereye düşer?" Başlangıç =
// kasa + banka (TL karşılığı). Beklenen hareketler VADESİNE göre dönemlere:
//   • Çek girişi   — alınan çek, portföyde ya da bankada tahsilde (ciro edilen/karşılıksız girmez).
//   • Alacak tahsili — carilerin AÇIK alacak kalemleri (yaşlandırmayla aynı FIFO; müşteri çek
//     verdiyse o tutar zaten carinin alacağından düşmüş, çift sayılmaz).
//   • Çek ödemesi  — verilen şahsi çek (portföyde = verildi, vadesinde hesaptan çıkacak).
//   • Borç ödemesi — carilere AÇIK borç kalemleri (tedarikçi, personel…).
// Vadesiz kalem yaşlandırmadaki gibi tarih + varsayılan vade. Vadesi GEÇMİŞ kalemler ayrı "Vadesi
// geçmiş" satırında (bugün beklenen); isteğe göre birikimli nakde katılmaz. Son dönemden sonrası
// "Sonrası" satırında. Kuru olmayan birim dışarıda, sayısı yazılı.
function finansNakitAkisi({ cariler, muhasebe, kurlar, defter = "Tümü", tarih, varsayilanVade = 0, aralik = "hafta", donemSayisi = 8, gecikmisDahil = true } = {}) {
  const bugun = tarih || bugunYerel();
  const bugunMu = !tarih || tarih >= bugunYerel();
  const kurTablosu = kurlar || (muhasebe && muhasebe.kurlar) || {};
  const kur = (pb) => ((pb || "TRY") === "TRY" ? 1 : parseFloat(kurTablosu[pb]) || 0);
  const yuv = (x) => Math.round((x || 0) * 100) / 100;
  const kapsar = (d) => defterKapsar(d, defter);
  const kurYok = new Set();
  let baslangic = 0;
  // 7b-1 (17 Aralık, M7b1-fk): gizli kayıt bayrakları. Başlangıç nakdi (kasa/banka), bir çekin dönemi ya da cari açık kalemleri
  // hesaplanamazsa ilgili toplam NaN olur ("gizli"); gizli kayıt 0 sayılmaz, atlanmaz. Gizli yoksa hesap aynen.
  let baslangicGizli = false; let cariGizli = false;
  [["kasalar"], ["bankalar"]].forEach(([anahtar]) => ((muhasebe && muhasebe[anahtar]) || []).forEach((h) => {
    const kapsamda = (h.hareketler || []).filter((x) => kapsar(x.defter) && finansGun(x.tarih) <= bugun);
    if (kapsamda.some((x) => alanGizliMi(x, "tutar"))) { baslangicGizli = true; return; }
    const bakiye = kapsamda
      .reduce((t, x) => t + (x.yon === "Giriş" ? (x.tutar || 0) : -(x.tutar || 0)), 0);
    const k = kur(h.paraBirimi);
    if (!k) { if (Math.abs(bakiye) > 0.004) kurYok.add(h.paraBirimi); return; }
    baslangic += bakiye * k;
  }));
  // Dönemler: hafta = bugünden 7'şer gün; ay = takvim ayı (ilki bugünden ay sonuna).
  const donemler = [];
  for (let i = 0; i < Math.max(1, donemSayisi); i++) {
    if (aralik === "ay") {
      const y = +bugun.slice(0, 4), m = +bugun.slice(5, 7) - 1 + i;
      const ilk = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
      const son = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
      donemler.push({ anahtar: ilk.slice(0, 7), bas: i === 0 ? bugun : ilk, son });
    } else {
      donemler.push({ anahtar: `h${i + 1}`, bas: finansGunEkle(bugun, 7 * i), son: finansGunEkle(bugun, 7 * i + 6) });
    }
  }
  const bos = () => ({ cekGiris: 0, alacak: 0, cekCikis: 0, borc: 0, kalemler: [], gizliTur: {} });
  const gecikmis = { anahtar: "gecikmis", ...bos() };
  const sonrasi = { anahtar: "sonrasi", bas: finansGunEkle(donemler[donemler.length - 1].son, 1), son: "", ...bos() };
  donemler.forEach((d) => Object.assign(d, bos()));
  const ekle = (tur, vade, tutar, pb, ad, ayrinti, gizli) => {
    const k = kur(pb);
    if (!k) { kurYok.add(pb); return; }
    const v = finansGun(vade) || bugun;
    const kova = v < bugun ? gecikmis : (donemler.find((d) => v <= d.son) || sonrasi);
    // 7b-1: gizli tutarlı kalem (maskeli çek) — kalem listede durur, tutarı ve dönemin o türü gizli.
    if (gizli) { kova.gizliTur[tur] = true; kova.kalemler.push({ tur, vade: v, tl: NaN, tutar: NaN, pb: pb || "TRY", ad, ayrinti, gizli: true }); return; }
    const tl = tutar * k;
    kova[tur] += tl;
    kova.kalemler.push({ tur, vade: v, tl: yuv(tl), tutar: yuv(tutar), pb: pb || "TRY", ad, ayrinti });
  };
  // Çekler.
  const girisler = new Map();
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => girisler.set(h.id, h)));
  ((muhasebe && muhasebe.cekler) || []).forEach((cek) => {
    const giris = cek.hareketId ? girisler.get(cek.hareketId) : null;
    if (!kapsar((giris && giris.defter) || cek.defter || "Genel")) return;
    const girisTarihi = finansGun((giris && giris.tarih) || cek.tarih || "");
    if (girisTarihi && girisTarihi > bugun) return;
    const durum = finansCekDurumu(cek, bugun, bugunMu);
    if (durum !== "Portföyde" && durum !== "Tahsilde") return;
    const cari = (cariler || []).find((c) => c.id === cek.cariId);
    const verilen = (cek.tip || "Alınan") === "Verilen";
    ekle(verilen ? "cekCikis" : "cekGiris", cek.vadeTarihi, cek.tutar || 0, cek.paraBirimi || "TRY",
      `Çek ${cek.cekNo || "numarasız"}${cek.banka ? ` · ${cek.banka}` : ""}`, cari ? cari.unvan : "", alanGizliMi(cek, "tutar"));
  });
  // Cari açık kalemleri.
  (cariler || []).forEach((c) => cariYaslandirma(c, { defter, tarih: bugun, varsayilanVade }).forEach((y) => {
    // 7b-1: bakiyesi gizli cari — açık kalemlerinin ne kadar ve ne zaman olduğu bilinmez → her dönemin tahsil / ödeme toplamı gizli.
    if (y.gizli) { cariGizli = true; return; }
    y.acikKalemler.forEach((k) => ekle(y.yon === "alacak" ? "alacak" : "borc", k.vade, k.kalan, y.pb, c.unvan, [k.fisNo, k.aciklama].filter(Boolean).join(" · ")));
  }));
  if (cariGizli) [gecikmis, ...donemler, sonrasi].forEach((d) => { d.gizliTur.alacak = true; d.gizliTur.borc = true; });
  const sonuclandir = (d) => {
    ["cekGiris", "alacak", "cekCikis", "borc"].forEach((k) => { d[k] = d.gizliTur[k] ? NaN : yuv(d[k]); });
    d.giris = yuv(d.cekGiris + d.alacak); d.cikis = yuv(d.cekCikis + d.borc); d.net = yuv(d.giris - d.cikis);
    // 7b-1: `yuv` NaN'ı 0'a çevirir (x || 0) — gizli tür varsa ara toplamlar açıkça NaN.
    if (Object.keys(d.gizliTur).length) {
      if (Number.isNaN(d.cekGiris) || Number.isNaN(d.alacak)) d.giris = NaN;
      if (Number.isNaN(d.cekCikis) || Number.isNaN(d.borc)) d.cikis = NaN;
      if (Number.isNaN(d.giris) || Number.isNaN(d.cikis)) d.net = NaN;
    }
    d.kalemler.sort((x, y) => x.vade.localeCompare(y.vade) || y.tl - x.tl);
    return d;
  };
  // 7b-1: başlangıç ya da bir dönem gizliyse birikimli nakit oradan sonra gizli (NaN; `yuv` NaN'ı 0 yapacağı için ayrıca korunur).
  if (baslangicGizli) baslangic = NaN;
  const yuvG = (x) => (Number.isNaN(x) ? NaN : yuv(x));
  let kumulatif = baslangic + (gecikmisDahil ? sonuclandir(gecikmis).net : (sonuclandir(gecikmis), 0));
  gecikmis.kumulatif = yuvG(kumulatif);
  donemler.forEach((d) => { sonuclandir(d); kumulatif += d.net; d.kumulatif = yuvG(kumulatif); });
  sonuclandir(sonrasi); sonrasi.kumulatif = yuvG(kumulatif + sonrasi.net);
  // En düşük nakit: hangi dönemde eksiye düşülüyor — tablonun asıl sorusu.
  // Vadesi geçenler bugün bekleniyorsa o satır da aday: ilk gün açığı orada görünür.
  const adaylar = [...(gecikmisDahil && gecikmis.kalemler.length ? [gecikmis] : []), ...donemler];
  // 7b-1 (17 Aralık, M7b1-fk): birikimli nakit gizli bir dönemdeyse "en düşük" hangi dönem bilinmez — gösterilmez (uydurulmaz).
  const enDusuk = adaylar.some((d) => Number.isNaN(d.kumulatif)) ? null
    : adaylar.reduce((m, d) => (m == null || d.kumulatif < m.kumulatif ? d : m), null);
  return { baslangic: yuvG(baslangic), gecikmis, donemler, sonrasi, enDusuk, kurYok: [...kurYok], bugun, gizli: baslangicGizli || cariGizli };
}

// ---- KART MALİYETİ vs GERÇEKLEŞEN (26 Eylül, v1.475.0) -------------------------------------------
//
// "Bu üretim reçeteye göre kaça çıkmalıydı, kaça çıktı?" Her üretim için:
//   • KART: reçete hammaddesi × adet × GÜNCEL birim fiyat + kartın proses/ara proses ücretleri × adet
//     (`finansMamulBirimDegeri` ile aynı eşleşme: mamul rengi + "Tüm Bedenler" ya da o beden).
//   • GERÇEKLEŞEN: üretime bağlı (`uretimId`) hammadde hareketlerinin NET çıkışı × aynı fiyat + üretime
//     bağlı "-İşçilik" cari fişleri (finansUretimDegerleri ile aynı kaynak).
//   • ESAS ADET: tamamlanan işte STOĞA GİREN çiftler (fire/eksik çıkan çift "fazla harcama" olarak
//     farka yansısın); devam edende planlanan adet — o yüzden devam edenlerde fark "şimdiye kadar
//     harcanan − tamamının kartı"dır, eksi görünmesi normal (ekranda yazılı).
// Fiyat iki tarafta AYNI (güncel) — fark yalnız MİKTAR sapmasını ve işçilik sapmasını gösterir;
// fiyat oynaması karşılaştırmayı kirletmez. Hammadde bazında ayrıntı: reçetede olmayan (ek malzeme)
// ve hiç kullanılmayan kalemler de görünür.
function finansMaliyetFarki({ uretim, stok, cariler, kurlar, kurGecmisi, tarih, araProsesler, yalnizTamamlanan = true } = {}) {
  const bugun = tarih || bugunYerel();
  const kurTablosu = kurlar || {};
  const maliyetBaglami = { cariler, stok, kurGecmisi, bugun };
  const yuv = (x) => Math.round((x || 0) * 100) / 100;
  const nrm = stokAnahtarNrm;
  const iscilikler = new Map();
  // 7b-1 (17 Aralık, M7b1-fk): gizli işçilik tutarı NaN olarak toplanır (eskiden 0) → o üretimin gerçek işçiliği ve toplamı gizli.
  (cariler || []).forEach((c) => (c.hareketler || []).forEach((h) => {
    if (!h.uretimId || !/-İşçilik$/.test(h.fisNo || "") || finansGun(h.tarih) > bugun) return;
    iscilikler.set(h.uretimId, (iscilikler.get(h.uretimId) || 0) + (cariTutarGizliMi(h) ? NaN : Math.abs(h.tutar || 0)));
  }));
  const sonuc = [];
  (uretim || []).forEach((u) => {
    if (!u) return;
    const tamamlandi = u.asama === "Tamamlandı";
    if (yalnizTamamlanan && !tamamlandi) return;
    const urun = (stok || []).find((p) => p.id === u.urunId);
    if (!urun) return;
    const gercek = new Map();   // hmId|renk|beden → net çıkış miktarı
    const giren = new Map();    // beden → stoğa giren çift
    let kurYok = null;
    (stok || []).forEach((p) => (p.hareketler || []).forEach((h) => {
      if (h.uretimId !== u.id || finansGun(h.tarih) > bugun) return;
      if (p.id === urun.id) { giren.set(nrm(h.beden), (giren.get(nrm(h.beden)) || 0) + (Number(h.miktar) || 0)); return; }
      const k = `${p.id}|${nrm(h.renk)}|${nrm(h.beden)}`;
      gercek.set(k, (gercek.get(k) || 0) - (Number(h.miktar) || 0));
    }));
    const girenCift = [...giren.values()].reduce((t, x) => t + x, 0);
    const plan = (u.bedenMiktarlari || []).filter((b) => Number(b.miktar) > 0);
    const esas = tamamlandi && girenCift > 0
      ? [...giren.entries()].filter(([, m]) => m > 0).map(([beden, miktar]) => ({ beden, miktar }))
      : (plan.length ? plan.map((b) => ({ beden: nrm(b.beden), miktar: Number(b.miktar) })) : [{ beden: "", miktar: Number(u.adet) || 0 }]);
    const esasAdet = esas.reduce((t, b) => t + b.miktar, 0);
    const kart = new Map();     // hmId|renk|beden → beklenen miktar
    esas.forEach((b) => (urun.recete || []).forEach((r) => {
      if (nrm(r.mamulRenk) !== nrm(u.renk)) return;
      if (r.mamulBeden && r.mamulBeden !== "Tüm Bedenler" && nrm(r.mamulBeden) !== b.beden) return;
      const k = `${r.hammaddeUrunId}|${nrm(r.renk)}|${nrm(r.beden)}`;
      kart.set(k, (kart.get(k) || 0) + (parseFloat(r.miktar) || 0) * b.miktar);
    }));
    const kalemler = [...new Set([...kart.keys(), ...gercek.keys()])].map((k) => {
      const [hmId, renk, beden] = k.split("|");
      const hm = (stok || []).find((p) => p.id === hmId);
      const bf = hammaddeBirimFiyati(hm, renk, beden, kurTablosu, maliyetBaglami);
      if (bf.pb !== "TRY" && !(parseFloat(kurTablosu[bf.pb]) > 0) && bf.kendiFiyat > 0) kurYok = bf.pb;
      const km = stokYuvarla(kart.get(k) || 0), gm = stokYuvarla(gercek.get(k) || 0);
      // 7b-1 (17 Aralık, M7b1-fk): son alış fiyatı gizli (077) → kalemin TL tutarları gizli (`yuv` NaN'ı 0 yapacağı için açıkça NaN).
      if (bf.gizli) {
        return { ad: (hm && hm.ad) || "?", renk: olcuGoster(renk), beden: olcuGoster(beden), birim: (hm && hm.birim) || "",
          kartMiktar: km, gercekMiktar: gm, birimFiyat: NaN, kartTL: NaN, gercekTL: NaN, farkTL: NaN, receteDisi: !kart.has(k), gizli: true };
      }
      return { ad: (hm && hm.ad) || "?", renk: olcuGoster(renk), beden: olcuGoster(beden), birim: (hm && hm.birim) || "",
        kartMiktar: km, gercekMiktar: gm, birimFiyat: yuv(bf.tl), kartTL: yuv(km * bf.tl), gercekTL: yuv(gm * bf.tl), farkTL: yuv((gm - km) * bf.tl),
        receteDisi: !kart.has(k) };
    }).filter((x) => Math.abs(x.kartMiktar) > 0.0005 || Math.abs(x.gercekMiktar) > 0.0005)
      .sort((x, y) => Math.abs(y.farkTL) - Math.abs(x.farkTL));
    const kartHammadde = kalemler.reduce((t, x) => t + x.kartTL, 0);
    const gercekHammadde = kalemler.reduce((t, x) => t + x.gercekTL, 0);
    const kartIscilik = finansIscilikBirim(urun, araProsesler) * esasAdet;
    const gercekIscilikHam = iscilikler.get(u.id);
    const gercekIscilik = Number.isNaN(gercekIscilikHam) ? NaN : (gercekIscilikHam || 0);
    // 7b-1: gizli kalem / işçilik varsa "hiç başlamamış" diye elenmez; toplamlar NaN → "gizli".
    const gizli = kalemler.some((x) => x.gizli) || Number.isNaN(gercekIscilik);
    if (!gizli && !(gercekHammadde > 0.004 || gercekIscilik > 0.004 || girenCift > 0)) return;   // hiç başlamamış
    const kartToplam = kartHammadde + kartIscilik, gercekToplam = gercekHammadde + gercekIscilik;
    if (gizli) {
      const g = (x) => (Number.isNaN(x) ? NaN : yuv(x));
      sonuc.push({
        uretim: u, urunAd: urun.ad, renk: u.renk || "", tamamlandi, esasAdet, girenCift: stokYuvarla(girenCift),
        planAdet: plan.reduce((t, b) => t + Number(b.miktar), 0) || Number(u.adet) || 0,
        kartHammadde: g(kartHammadde), gercekHammadde: g(gercekHammadde), kartIscilik: g(kartIscilik), gercekIscilik: g(gercekIscilik),
        kartToplam: g(kartToplam), gercekToplam: g(gercekToplam), fark: NaN, farkYuzde: NaN,
        birimKart: esasAdet ? g(kartToplam / esasAdet) : null, birimGercek: esasAdet ? g(gercekToplam / esasAdet) : null,
        kalemler, kurYok, iscilikKartYok: !(finansIscilikBirim(urun, araProsesler) > 0), gizli: true,
      });
      return;
    }
    sonuc.push({
      uretim: u, urunAd: urun.ad, renk: u.renk || "", tamamlandi, esasAdet, girenCift: stokYuvarla(girenCift),
      planAdet: plan.reduce((t, b) => t + Number(b.miktar), 0) || Number(u.adet) || 0,
      kartHammadde: yuv(kartHammadde), gercekHammadde: yuv(gercekHammadde), kartIscilik: yuv(kartIscilik), gercekIscilik: yuv(gercekIscilik),
      kartToplam: yuv(kartToplam), gercekToplam: yuv(gercekToplam), fark: yuv(gercekToplam - kartToplam),
      farkYuzde: kartToplam > 0 ? Math.round(((gercekToplam - kartToplam) / kartToplam) * 1000) / 10 : null,
      birimKart: esasAdet ? yuv(kartToplam / esasAdet) : null, birimGercek: esasAdet ? yuv(gercekToplam / esasAdet) : null,
      kalemler, kurYok, iscilikKartYok: !(finansIscilikBirim(urun, araProsesler) > 0),
    });
  });
  // 7b-1: gizli farklı satır (NaN) sıralamada sona (karşılaştırıcı NaN dönmesin).
  return sonuc.sort((a, b) => (Number.isNaN(b.fark) ? -1 : 0) - (Number.isNaN(a.fark) ? -1 : 0) || Math.abs(b.fark) - Math.abs(a.fark));
}

// BİLANÇO ÖZETİ — grup toplamları (TL) ve net varlık. Kuru olmayan satırlar toplam dışı, sayılıyor.
function finansOzet(satirlar) {
  const gruplar = {};
  let varlik = 0, yukumluluk = 0, bilgi = 0, kurYok = 0;
  // 7b-1 (17 Aralık, M7b1-fk): gizli satırın girdiği grup ve taraf toplamı GİZLİ (NaN; gösterim "gizli"). Gizli satırı atlayıp kalanı
  // toplamak yanlış rakam olurdu (240 S-2). Yönü gizli cari ("Gizli" taraf) varlığı da yükümlülüğü de gizler; net ikisinden.
  const gizliTaraf = { varlik: false, yukumluluk: false, bilgi: false };
  (satirlar || []).forEach((s) => {
    if (s.gizli) {
      gruplar[s.grup] = gruplar[s.grup] || { taraf: s.taraf, toplam: 0, adet: 0 };
      gruplar[s.grup].gizli = true;
      gruplar[s.grup].adet += 1;
      if (s.taraf === "Varlık") gizliTaraf.varlik = true;
      else if (s.taraf === "Yükümlülük") gizliTaraf.yukumluluk = true;
      else if (s.taraf === "Bilgi") gizliTaraf.bilgi = true;
      else { gizliTaraf.varlik = true; gizliTaraf.yukumluluk = true; }
      return;
    }
    if (s.tlKarsiligi == null) { kurYok += 1; return; }
    gruplar[s.grup] = gruplar[s.grup] || { taraf: s.taraf, toplam: 0, adet: 0 };
    gruplar[s.grup].toplam += s.tlKarsiligi;
    gruplar[s.grup].adet += 1;
    if (s.taraf === "Varlık") varlik += s.tlKarsiligi;
    else if (s.taraf === "Yükümlülük") yukumluluk += s.tlKarsiligi;
    else bilgi += s.tlKarsiligi;
  });
  const yuv = (x) => Math.round(x * 100) / 100;
  Object.values(gruplar).forEach((g) => { g.toplam = g.gizli ? NaN : yuv(g.toplam); });
  if (gizliTaraf.varlik || gizliTaraf.yukumluluk || gizliTaraf.bilgi) {
    const v = gizliTaraf.varlik ? NaN : yuv(varlik), y = gizliTaraf.yukumluluk ? NaN : yuv(yukumluluk);
    return { gruplar, varlik: v, yukumluluk: y, net: yuv(v - y), bilgi: gizliTaraf.bilgi ? NaN : yuv(bilgi), kurYok, gizli: true };
  }
  return { gruplar, varlik: yuv(varlik), yukumluluk: yuv(yukumluluk), net: yuv(varlik - yukumluluk), bilgi: yuv(bilgi), kurYok };
}

// GRID TAŞMASI: grid öğesinin varsayılan min-width'i içeriği kadar; geniş tablo (yaşlandırma,
// 20+ sütunlu rapor) kabı büyütüp bütün sayfayı yana kaydırıyordu (ekran görüntüsünde ölçüldü).
// Kaplar `minmax(0, 1fr)` ile daraltılıyor; tablo kendi kabında kayıyor.
function FinansRaporu({ cariler, muhasebe, stok, uretim, araProsesler, raporlar, onRaporlarKaydet, aktifKullanici, showToast, firmaBilgileri, tanimlar, saveTanimlar }) {
  const [defter, setDefter] = useState("Tümü");   // "Tümü" | "Genel" | "Resmi" | "YanYana"
  const [tarih, setTarih] = useState("");
  const [mamulDegerleme, setMamulDegerleme] = useState("maliyet");
  // GÖRÜNÜM (v1.464.0): "ozet" varlık özeti · "yas" alacak/borç yaşlandırma. Kayıtlı raporlar ikisinde de.
  const [gorunum, setGorunum] = useState("ozet");
  const [yasYon, setYasYon] = useState("alacak");
  const [varsayilanVade, setVarsayilanVade] = useState("0");
  const kurlar = (muhasebe && muhasebe.kurlar) || {};
  const vadeGun = Math.max(0, parseInt(varsayilanVade, 10) || 0);
  const ortak = { cariler, muhasebe, stok, uretim, araProsesler, kurlar, tarih, mamulDegerleme, varsayilanVade: vadeGun };
  // YAN YANA: iki defterin satırları birlikte (Defter sütunu ayırır); özet iki sütunlu.
  const satirlar = defter === "YanYana"
    ? [...finansRaporSatirlari({ ...ortak, defter: "Genel" }), ...finansRaporSatirlari({ ...ortak, defter: "Resmi" })]
    : finansRaporSatirlari({ ...ortak, defter });
  const ozetler = defter === "YanYana"
    ? [["Genel", finansOzet(satirlar.filter((s) => s.defter === "Genel"))], ["Resmi", finansOzet(satirlar.filter((s) => s.defter === "Resmi"))]]
    : [[defter === "Tümü" ? "Tüm defterler" : defter, finansOzet(satirlar)]];
  // 7b-1 (17 Aralık, M7b1-fk): gizli toplam NaN taşır (finansOzet); `v || 0` onu "0,00 ₺" yapardı → "gizli".
  // 7b-1: gizli satır varsa rapor motorunun (245) para sütunu toplamları gizli satırı 0 sayardı (`rSayi`) → bu durumda toplanmaz.
  const gizliSatirVar = satirlar.some((s) => s.gizli);
  const nanD = finansNanDurumu(gizliSatirVar);   // 937: NaN'ın nedeni bu görünümün kaynağından
  const para = (v) => (Number.isNaN(v) ? hesaplanamazMetni(nanD) : `${(v || 0).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`);
  const raporAlanlari = gizliSatirVar ? FINANS_RAPOR_ALANLARI.map((a) => (a.tip === "para" ? { ...a, toplanmaz: true } : a)) : FINANS_RAPOR_ALANLARI;
  const fiyatsizSayisi = satirlar.filter((s) => s.grup === "Stoklar" && /fiyat\/maliyet yok/.test(s.not || "")).length;
  const kurYokSayisi = satirlar.filter((s) => s.tlKarsiligi == null).length;
  // Hazır şablonlar + kayıtlılar. Kaydedilen (değiştirilmiş) hazır şablon kendi kimliğiyle geçerli.
  const kayitli = raporlar || [];
  const gorunenRaporlar = [...FINANS_HAZIR_RAPORLAR.filter((h) => !kayitli.some((r) => r.id === h.id)), ...kayitli];
  // Kaydederken DOKUNULMAMIŞ hazır şablonlar veriye yazılmıyor (nesne kimliğiyle ayırt ediliyor).
  const raporlariKaydet = (liste) => onRaporlarKaydet((liste || []).filter((r) => !FINANS_HAZIR_RAPORLAR.includes(r)));
  const secim = (deger, set, secenekler) => (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
      {secenekler.map(([d, ad]) => (
        <button key={d} type="button" onClick={() => set(d)} data-finans-secim={d}
          style={{ padding: "5px 11px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700, cursor: "pointer",
            border: `1.5px solid ${deger === d ? "var(--erp-primary)" : "var(--erp-line)"}`,
            background: deger === d ? "var(--erp-primary)" : "#fff", color: deger === d ? "#fff" : "var(--erp-text-2)" }}>
          {ad}
        </button>
      ))}
    </div>
  );
  const etiket = { fontSize: 11, fontWeight: 700, color: "var(--erp-text-3)", textTransform: "uppercase", letterSpacing: ".04em" };
  const gruplar = FINANS_GRUP_SIRASI.filter((g) => ozetler.some(([, o]) => o.gruplar[g]));
  // 7b-1: "Gizli" taraf yalnız bakiyesi gizli cari varken dolar; yoksa satır üretmez.
  const taraflar = [["Varlık", "VARLIKLAR"], ["Yükümlülük", "YÜKÜMLÜLÜKLER"], ["Bilgi", "BİLGİ (net varlığa girmez)"], ["Gizli", "YÖNÜ GİZLİ (bakiye gizli — alacak mı borç mu bilinmiyor)"]];

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "flex-end", background: "var(--erp-panel)", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 12 }}>
        <div style={{ display: "grid", gap: 4 }}>
          <span style={etiket}>Görünüm</span>
          {secim(gorunum, setGorunum, [["ozet", "Varlık Özeti"], ["yas", "Yaşlandırma"], ["donem", "Dönem Karşılaştırma"], ["nakit", "Nakit Akışı"], ["maliyet", "Maliyet Farkı"], ["gunsonu", "Gün Sonu"]])}
        </div>
        {/* GÜN SONU (v1.687.0 — kullanıcı: "gün sonu finans raporunun içine alınabilir, benzer"): kendi gün/defter
            seçicisi ve indirme/e-posta düğmeleri var (264); buradaki ortak süzgeçler ona uygulanmaz, gizlenir. */}
        {gorunum !== "gunsonu" && <>
        <div style={{ display: "grid", gap: 4 }}>
          <span style={etiket}>Defter</span>
          {secim(defter, setDefter, [["Tümü", "Tümü"], ["Genel", "Genel"], ["Resmi", "Resmi"], ["YanYana", "Genel · Resmi yan yana"]])}
        </div>
        <label style={{ display: "grid", gap: 4 }}>
          <span style={etiket}>Tarih itibarıyla</span>
          <input type="date" data-finans-tarih="1" value={tarih} onChange={(e) => setTarih(e.target.value)} style={{ ...inputStyle, width: 160 }} />
        </label>
        {/* VARSAYILAN VADE: satış fişlerinde vade çoğunlukla boş; "30" yazılırsa vadesiz her kalem
            30 gün vadeli sayılır (yaş vade gününden başlar). Vadesi yazılı kalem kendi vadesini kullanır. */}
        <label style={{ display: "grid", gap: 4 }}>
          <span style={etiket}>Varsayılan vade (gün)</span>
          <input type="number" min="0" step="1" data-finans-vade="1" value={varsayilanVade} onChange={(e) => setVarsayilanVade(e.target.value)} style={{ ...inputStyle, width: 90 }} />
        </label>
        {(gorunum === "ozet" || gorunum === "donem") && <div style={{ display: "grid", gap: 4 }}>
          <span style={etiket}>Mamul değerleme</span>
          {secim(mamulDegerleme, setMamulDegerleme, [["maliyet", "Hammadde + işçilik"], ["hammadde", "Yalnız hammadde"], ["satis", "Satış fiyatı"], ["alis", "Kart alış fiyatı"]])}
        </div>}
        </>}
      </div>
      {gorunum === "gunsonu" && <GunSonuRaporu cariler={cariler} muhasebe={muhasebe} stok={stok} uretim={uretim} tanimlar={tanimlar}
        saveTanimlar={saveTanimlar} aktifKullanici={aktifKullanici} showToast={showToast} />}

      {gorunum === "yas" && (
        <div id="finans-yas-yazdir" style={{ background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 14, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            {secim(yasYon, setYasYon, [["alacak", "Alacaklar"], ["borc", "Borçlar"]])}
            <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
              {tarih ? `${tarihYaz(tarih)} itibarıyla` : "bugün itibarıyla"} · FIFO: ödemeler en eski kalemi kapatır{vadeGun ? ` · vadesiz kalemler ${vadeGun} gün vadeli` : ""}
            </span>
            <button type="button" className="btn-ghost no-print" style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 12 }}
              onClick={() => indirYazdirilabilirHTML("#finans-yas-yazdir", `${yasYon === "alacak" ? "Alacak" : "Borc"}-Yaslandirma-${tarih || bugunYerel()}`)}>
              <Printer size={13} /> Yazdır
            </button>
          </div>
          {(defter === "YanYana" ? ["Genel", "Resmi"] : [defter]).map((d) => (
            <YaslandirmaTablosu key={d} cariler={cariler} defter={d} tarih={tarih} varsayilanVade={vadeGun} yon={yasYon} kurlar={kurlar}
              baslik={`${yasYon === "alacak" ? "Alacak" : "Borç"} Yaşlandırma${d === "Tümü" ? "" : ` — ${d} defter`}`} />
          ))}
        </div>
      )}

      {/* YENİ GÖRÜNÜMLER (v1.475.0). "Yan yana" defter seçimi bunlarda tek tabloya sığmıyor: Tümü sayılıyor. */}
      {gorunum === "donem" && <DonemKarsilastirmaGorunumu ortak={{ ...ortak, defter: defter === "YanYana" ? "Tümü" : defter }} tarih={tarih} yanYana={defter === "YanYana"} />}
      {gorunum === "nakit" && <NakitAkisiGorunumu cariler={cariler} muhasebe={muhasebe} kurlar={kurlar} defter={defter === "YanYana" ? "Tümü" : defter} tarih={tarih} varsayilanVade={vadeGun} yanYana={defter === "YanYana"} />}
      {gorunum === "maliyet" && <MaliyetFarkiGorunumu uretim={uretim} stok={stok} cariler={cariler} kurlar={kurlar} kurGecmisi={muhasebe && muhasebe.kurGecmisi} tarih={tarih} araProsesler={araProsesler} />}

      {gorunum === "ozet" && <div id="finans-ozet-yazdir" data-finans-ozet="1" style={{ background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 14, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <b style={{ fontSize: 15 }}>Varlık Özeti{(firmaBilgileri || {}).unvan ? ` — ${firmaBilgileri.unvan}` : ""}</b>
          <span className="mono" style={{ fontSize: 11, color: "var(--erp-text-2)" }}>
            {tarih ? `${tarihYaz(tarih)} itibarıyla` : "bugün itibarıyla"} · kurlar: {Object.entries(kurlar).filter(([k, v]) => /^[A-Z]{3}$/.test(k) && v).map(([k, v]) => `${k} ${v}`).join(", ") || "yok"}
          </span>
          <button type="button" className="btn-ghost no-print" style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 12 }}
            onClick={() => indirYazdirilabilirHTML("#finans-ozet-yazdir", `Varlik-Ozeti-${tarih || bugunYerel()}`)}>
            <Printer size={13} /> Yazdır
          </button>
        </div>
        <table style={{ width: "100%" }}>
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Grup</th>
              {ozetler.map(([ad]) => <th key={ad} style={{ textAlign: "right" }}>{ad}</th>)}
              {ozetler.length === 2 && <th style={{ textAlign: "right" }}>Fark (Genel − Resmi)</th>}
            </tr>
          </thead>
          <tbody>
            {taraflar.map(([taraf, baslik]) => {
              const tarafGruplari = gruplar.filter((g) => ozetler.some(([, o]) => o.gruplar[g] && o.gruplar[g].taraf === taraf));
              if (tarafGruplari.length === 0) return null;
              return (
                <React.Fragment key={taraf}>
                  <tr><td colSpan={ozetler.length + 2} style={{ fontSize: 11, fontWeight: 800, color: "var(--erp-text-3)", paddingTop: 10 }}>{baslik}</td></tr>
                  {tarafGruplari.map((g) => {
                    const deger = (o) => (o.gruplar[g] ? o.gruplar[g].toplam : 0);
                    return (
                      <tr key={g} data-finans-ozet-grup={g}>
                        <td>{g}</td>
                        {ozetler.map(([ad, o]) => <td key={ad} className="mono" style={{ textAlign: "right" }}>{para(deger(o))}</td>)}
                        {ozetler.length === 2 && <td className="mono" style={{ textAlign: "right", color: "var(--erp-text-2)" }}>{para(deger(ozetler[0][1]) - deger(ozetler[1][1]))}</td>}
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
            {[["Toplam varlık", "varlik"], ["Toplam yükümlülük", "yukumluluk"], ["NET VARLIK", "net"]].map(([ad, k]) => (
              <tr key={k} data-finans-ozet-toplam={k} style={{ borderTop: "2px solid var(--erp-line)" }}>
                <td style={{ fontWeight: 800 }}>{ad}</td>
                {ozetler.map(([d, o]) => (
                  <td key={d} className="mono" style={{ textAlign: "right", fontWeight: 800, color: k === "net" ? (o.net >= 0 ? "var(--erp-primary)" : "var(--erp-warn)") : undefined }}>{para(o[k])}</td>
                ))}
                {ozetler.length === 2 && <td className="mono" style={{ textAlign: "right", fontWeight: 700 }}>{para(ozetler[0][1][k] - ozetler[1][1][k])}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ fontSize: 11, color: "var(--erp-text-2)", display: "grid", gap: 2 }}>
          <span>Stok defter ayırmaz (mal fiziksel ve tek) — her iki defterde aynı stok değeri görünür.
            {mamulDegerleme === "maliyet" ? " Mamul = reçete hammaddesi (güncel alış fiyatı) + kartın proses ücretleri; genel gider stok değerine girmez." : mamulDegerleme === "hammadde" ? " Mamul = yalnız reçete hammaddesi; işçilik dahil değil." : ""}</span>
          {/* ÜRETİMDEKİ MALLAR — gerçekleşen maliyet ve işçiliğin ödenen/ödenmemiş kısmı (v1.465.0). */}
          {(() => {
            const wip = satirlar.filter((x) => x.kalem === "Üretimdeki mal (yarı mamul)" && (defter !== "YanYana" || x.defter === "Genel"));
            if (wip.length === 0) return null;
            // 7b-1: gizli satırın hücresi "(gizli)" metnidir — toplanırsa metin birleşirdi; o pay gizli (NaN → "gizli").
            const t = (k) => wip.reduce((a, x) => a + (typeof x[k] === "string" ? NaN : (x[k] || 0)), 0);
            return (
              <span data-finans-uretim-ozet="1">
                Üretimdeki mallar ({wip.length} üretim): <b className="mono">{para(t("tlKarsiligi"))}</b> — gerçekleşen hammadde {para(t("hammaddeDegeri"))} +
                işçilik {para(t("iscilikDegeri"))} (ödenen {para(t("iscilikOdenen"))} · <b>ödenmemiş {para(t("iscilikOdenmemis"))}</b>, personel borçlarında), bitmiş mala aktarılan düşülerek.
              </span>
            );
          })()}
          {/* 7b-1 (17 Aralık, M7b1-fk): gizli kayıt varsa neden "gizli" yazdığı söylenir. */}
          {gizliSatirVar && <span data-finans-gizli="1" style={{ color: "var(--erp-warn)" }}>⚠ Bazı kayıtların tutarı bu kullanıcıya {GIZLI_HUCRE} — girdikleri toplamlar da {GIZLI_HUCRE} (eksik veriden rakam gösterilmez).</span>}
          {fiyatsizSayisi > 0 && <span style={{ color: "#B7791F" }}>⚠ {fiyatsizSayisi} stok kaleminin fiyatı/maliyeti yok — değeri 0 sayıldı ("Stok Değeri" raporunda Not sütununda).</span>}
          {kurYokSayisi > 0 && <span style={{ color: "var(--erp-warn)" }}>⚠ {kurYokSayisi} kalemin para biriminde kur yok — toplamlara girmedi. Üst şeritteki kur rozetinden girin.</span>}
        </div>
      </div>}

      <RaporSekmesi
        modulAnahtari="finans"
        baslik="Finans Raporu"
        alanlar={raporAlanlari}
        satirlar={satirlar}
        raporlar={gorunenRaporlar}
        onRaporlarKaydet={raporlariKaydet}
        aktifKullanici={aktifKullanici}
        showToast={showToast}
        arama=""
      />
    </div>
  );
}

// ---- YAŞLANDIRMA GÖRÜNÜMÜ (v1.464.0) ----------------------------------------------------------
// Üstte dilim toplamları (TL) ve yığılmış çubuk; altında cari başına tablo. Satıra dokununca o
// carinin AÇIK KALEMLERİ (hangi fiş, ne kadarı kaldı, kaç gündür) açılıyor — "neden 90+ gün?"
// sorusunun cevabı. Para birimi başına ayrı satır; TL toplamı kurla (kur yoksa dışarıda, yazılı).
const YAS_RENKLERI = ["#5B8C5A", "#9DB35A", "#D6B24C", "#E0913F", "#D0643A", "#A8322D"];

function YaslandirmaTablosu({ cariler, defter, tarih, varsayilanVade, yon, kurlar, baslik }) {
  const [acikId, setAcikId] = useState(null);
  const kurTL = (pb) => (pb === "TRY" ? 1 : parseFloat((kurlar || {})[pb]) || 0);
  const satirlar = (cariler || []).flatMap((c) => cariYaslandirma(c, { defter, tarih, varsayilanVade })
    // 7b-1 (17 Aralık, M7b1-fk): bakiyesi gizli cari yönü bilinmediği için iki tabloda da "gizli" satırla durur (atlanırsa toplam eksik kalırdı).
    .filter((y) => y.yon === yon || y.gizli)
    .map((y) => ({ ...y, cari: c, anahtar: `${c.id}|${y.pb}`, tl: kurTL(y.pb) ? Math.abs(y.bakiye) * kurTL(y.pb) : null })))
    .sort((a, b) => (b.tl || 0) - (a.tl || 0));
  const tlDilim = Object.fromEntries(YAS_DILIMLERI.map((d) => [d.anahtar, 0]));
  let tlToplam = 0; const kursuz = new Set();
  satirlar.forEach((s) => {
    const k = kurTL(s.pb);
    if (!k) { kursuz.add(s.pb); return; }
    YAS_DILIMLERI.forEach((d) => { tlDilim[d.anahtar] += s.kovalar[d.anahtar] * k; });
    tlToplam += Math.abs(s.bakiye) * k;
  });
  const pbToplam = {};
  satirlar.forEach((s) => {
    const t = (pbToplam[s.pb] = pbToplam[s.pb] || { bakiye: 0, ...Object.fromEntries(YAS_DILIMLERI.map((d) => [d.anahtar, 0])) });
    t.bakiye += Math.abs(s.bakiye);
    YAS_DILIMLERI.forEach((d) => { t[d.anahtar] += s.kovalar[d.anahtar]; });
  });
  // 7b-1: NaN (gizli) → "gizli"; boş ya da "NaN ₺" değil.
  const nanD = finansNanDurumu(satirlar.some((x) => x.gizli));   // 937: gizli satır yoksa NaN bozuk veriden
  const sayi = (v) => (Number.isNaN(v) ? hesaplanamazMetni(nanD) : v ? (Math.round(v * 100) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "");
  const tlYaz = (v) => (Number.isNaN(v) ? hesaplanamazMetni(nanD) : `${(Math.round(v * 100) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`);
  const hucre = { padding: "5px 8px", fontSize: 12, borderBottom: "1px solid var(--erp-line-soft)" };
  const sag = { ...hucre, textAlign: "right" };
  const kapId = `finans-yas-${yon}-${defter}`;
  const gecenOran = tlToplam > 0 ? Math.round(((tlToplam - tlDilim.yasVadesiGelmemis) / tlToplam) * 100) : 0;
  // 7b-1: toplam gizliyse oran da gizli ("%0" yazılmaz).
  const gecenOranMetni = Number.isNaN(tlToplam) ? hesaplanamazMetni(nanD) : `%${gecenOran}`;

  return (
    <div data-finans-yas={`${yon}|${defter}`} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <b style={{ fontSize: 14 }}>{baslik}</b>
        <span className="mono" style={{ fontSize: 12 }} data-finans-yas-toplam="1">Toplam {tlYaz(tlToplam)} · vadesi geçen {gecenOranMetni}</span>
        <button type="button" className="btn-ghost no-print" style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 12 }}
          onClick={() => raporExcelAktar(kapId, `${baslik}`)}>
          <Download size={13} /> Excel
        </button>
      </div>
      {/* DİLİM ÇUBUĞU — tutarın yaşa göre dağılımı; renk yeşilden (vadesi gelmemiş) kırmızıya. */}
      {tlToplam > 0 && (
        <div style={{ display: "grid", gap: 6 }}>
          <div style={{ display: "flex", height: 14, borderRadius: 7, overflow: "hidden", border: "1px solid var(--erp-line-soft)" }}>
            {YAS_DILIMLERI.map((d, i) => (tlDilim[d.anahtar] > 0 ? (
              <div key={d.anahtar} title={`${d.ad}: ${tlYaz(tlDilim[d.anahtar])}`} style={{ width: `${(tlDilim[d.anahtar] / tlToplam) * 100}%`, background: YAS_RENKLERI[i] }} />
            ) : null))}
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11 }}>
            {YAS_DILIMLERI.map((d, i) => (
              <span key={d.anahtar} data-finans-yas-dilim={d.anahtar} style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: YAS_RENKLERI[i] }} />
                {d.ad}: <b className="mono">{tlYaz(tlDilim[d.anahtar])}</b>
                <span style={{ color: "var(--erp-text-3)" }}>(%{Math.round((tlDilim[d.anahtar] / tlToplam) * 100)})</span>
              </span>
            ))}
          </div>
        </div>
      )}
      <div id={kapId} style={{ overflowX: "auto" }}>
        {satirlar.length === 0 ? (
          <div style={{ fontSize: 13, color: "var(--erp-text-3)", padding: 10 }}>{yon === "alacak" ? "Açık alacak yok." : "Açık borç yok."}</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {["Cari", "P.B.", "Bakiye", ...YAS_DILIMLERI.map((d) => d.ad), "Ort. gecikme", "En eski"].map((b, i) => (
                  <th key={b} style={{ ...hucre, fontSize: 11, color: "var(--erp-text-2)", textAlign: i < 2 ? "left" : "right", borderBottom: "2px solid var(--erp-text)", whiteSpace: "nowrap" }}>{b}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {satirlar.map((s) => (
                <React.Fragment key={s.anahtar}>
                  <tr data-finans-yas-satir={s.cari.unvan} onClick={() => setAcikId(acikId === s.anahtar ? null : s.anahtar)} style={{ cursor: "pointer" }}>
                    <td style={{ ...hucre, fontWeight: 600 }}>{s.cari.unvan}{s.cari.pasif ? <span style={{ fontSize: 10, color: "var(--erp-purple)" }}> · pasif</span> : null}</td>
                    <td className="mono" style={hucre}>{s.pb}</td>
                    <td className="mono" style={{ ...sag, fontWeight: 700 }}>{sayi(Math.abs(s.bakiye))}</td>
                    {YAS_DILIMLERI.map((d, i) => (
                      <td key={d.anahtar} className="mono" style={{ ...sag, color: s.kovalar[d.anahtar] ? YAS_RENKLERI[i] : undefined, fontWeight: s.kovalar[d.anahtar] && i >= 3 ? 700 : 400 }}>{sayi(s.kovalar[d.anahtar])}</td>
                    ))}
                    <td className="mono" style={sag}>{s.ortalamaGecikme ? `${s.ortalamaGecikme} gün` : ""}</td>
                    <td className="mono" style={sag}>{s.enEskiGun != null && s.enEskiGun >= 0 ? `${s.enEskiGun} gün` : ""}</td>
                  </tr>
                  {/* AÇIK KALEMLER — hangi fişin ne kadarı ödenmedi. Excel ve baskıya girmez. */}
                  {acikId === s.anahtar && (
                    <tr className="no-print" data-finans-yas-kalemler={s.cari.unvan}>
                      <td colSpan={5 + YAS_DILIMLERI.length} style={{ padding: "6px 8px 10px 20px", background: "var(--erp-panel)" }}>
                        <div style={{ display: "grid", gap: 3 }}>
                          {s.acikKalemler.map((k) => (
                            <div key={k.id} className="mono" style={{ fontSize: 11, display: "flex", gap: 10, flexWrap: "wrap" }}>
                              <span style={{ color: "var(--erp-text-3)", minWidth: 74 }}>{tarihYaz(k.tarih)}</span>
                              <span style={{ minWidth: 110 }}>{k.fisNo || "fiş no yok"}</span>
                              <span style={{ color: "var(--erp-text-2)", flex: 1, minWidth: 120 }}>{k.aciklama}</span>
                              <span>vade {tarihYaz(k.vade)}</span>
                              <b>{sayi(k.kalan)} {PARA_SEMBOLU[s.pb] || s.pb}</b>
                              {k.kismen && <span style={{ color: "var(--erp-text-3)" }}>({sayi(k.tutar)} tutarın kalanı)</span>}
                              <span style={{ color: k.gun < 0 ? YAS_RENKLERI[0] : k.gun > 90 ? YAS_RENKLERI[5] : YAS_RENKLERI[3], fontWeight: 700 }}>
                                {k.gun < 0 ? `vadeye ${-k.gun} gün` : `${k.gun} gün gecikmiş`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
            <tfoot>
              {Object.entries(pbToplam).map(([pb, t]) => (
                <tr key={pb} data-finans-yas-pb-toplam={pb} style={{ fontWeight: 700, borderTop: "2px solid var(--erp-text)" }}>
                  <td style={hucre}>Toplam</td>
                  <td className="mono" style={hucre}>{pb}</td>
                  <td className="mono" style={sag}>{sayi(t.bakiye)}</td>
                  {YAS_DILIMLERI.map((d) => <td key={d.anahtar} className="mono" style={sag}>{sayi(t[d.anahtar])}</td>)}
                  <td style={hucre} /><td style={hucre} />
                </tr>
              ))}
            </tfoot>
          </table>
        )}
      </div>
      {kursuz.size > 0 && <span style={{ fontSize: 11, color: "var(--erp-warn)" }}>⚠ {[...kursuz].join(", ")} kuru yok — TL toplamına ve çubuğa girmedi (tabloda kendi biriminde).</span>}
    </div>
  );
}

// ---- ORTAK: sayı biçimi ve seçim düğmeleri (v1.475.0 görünümleri) --------------------------------
// 7b-1 (17 Aralık, M7b1-fk): gizli değer NaN taşınır; `v || 0` onu "0,00 ₺" yapardı → "gizli". Yüzde de öyle ("—" = hesaplanmadı değil).
// 7b-1 (17 Aralık, 937): NaN tek başına "gizli" DEMEZ — gizli olmayan bozuk tutar da NaN üretir. `durum` görünümün kaynağından
// gelir (görünümde gizli satır var mı: "gizli"; yoksa NaN bozuk veridendir: "bozuk" → "hatalı veri"). Verilmezse eski etiket
// ("gizli") korunur. SINIR: neden GÖRÜNÜM düzeyinde — aynı görünümde hem gizli hem bozuk varsa bozuktan NaN olan hücre de "gizli".
const finansTL = (v, durum = "gizli") => (Number.isNaN(v) ? hesaplanamazMetni(durum) : `${(Math.round((v || 0) * 100) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`);
const finansYuzde = (v, durum = "gizli") => (v == null ? "—" : Number.isNaN(v) ? hesaplanamazMetni(durum) : `${v > 0 ? "+" : v < 0 ? "−" : ""}%${Math.abs(v).toLocaleString("tr-TR")}`);
// Görünümün NaN nedeni: kayıtlarından biri gizliyse "gizli", değilse "bozuk".
function finansNanDurumu(gizliVar) { return gizliVar ? "gizli" : "bozuk"; }
function FinansSecim({ deger, onDegis, secenekler, veriAdi }) {
  return (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
      {secenekler.map(([d, ad]) => (
        <button key={d} type="button" onClick={() => onDegis(d)} {...{ [veriAdi || "data-finans-secim"]: d }}
          style={{ padding: "4px 10px", borderRadius: "var(--erp-r-pill)", fontSize: 12, fontWeight: 700, cursor: "pointer",
            border: `1.5px solid ${deger === d ? "var(--erp-primary)" : "var(--erp-line)"}`,
            background: deger === d ? "var(--erp-primary)" : "#fff", color: deger === d ? "#fff" : "var(--erp-text-2)" }}>
          {ad}
        </button>
      ))}
    </div>
  );
}
const FINANS_KAP = { background: "#fff", border: "1px solid var(--erp-line-soft)", borderRadius: "var(--erp-r-md)", padding: 14, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10 };
const FINANS_HUCRE = { padding: "5px 8px", fontSize: 12, borderBottom: "1px solid var(--erp-line-soft)" };
// Tutarlar sarılmıyor: dar ekranda "230,00 ₺" iki satıra bölünüyordu; tablo kendi kabında kayar.
const FINANS_SAG = { ...FINANS_HUCRE, textAlign: "right", whiteSpace: "nowrap" };
const finansFarkRengi = (v, iyiYon = 1) => (!v ? undefined : v * iyiYon > 0 ? "#3F7D3A" : "var(--erp-warn)");

// ---- DÖNEM KARŞILAŞTIRMA GÖRÜNÜMÜ --------------------------------------------------------------
function DonemKarsilastirmaGorunumu({ ortak, tarih, yanYana }) {
  const b = tarih || bugunYerel();
  // Hazır karşılaştırma noktaları: geçen ay sonu (varsayılan), geçen yıl sonu, 30 gün önce.
  const gecenAySonu = new Date(Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, 0)).toISOString().slice(0, 10);
  const gecenYilSonu = `${+b.slice(0, 4) - 1}-12-31`;
  const otuzGunOnce = finansGunEkle(b, -30);
  const [tarihA, setTarihA] = useState(gecenAySonu);
  const k = finansDonemKarsilastir({ ...ortak, tarihA, tarihB: b });
  const donemNanD = finansNanDurumu(!!(k.a.gizli || k.b.gizli));   // 937: iki tarihin özetinden biri gizliyse "gizli", yoksa "bozuk"
  // 7b-1 (17 Aralık, M7b1-fk): "Gizli" taraf yalnız bakiyesi gizli cari varken dolar.
  const taraflar = [["Varlık", "VARLIKLAR"], ["Yükümlülük", "YÜKÜMLÜLÜKLER"], ["Bilgi", "BİLGİ (net varlığa girmez)"], ["Gizli", "YÖNÜ GİZLİ (bakiye gizli)"]];
  const toplamAdi = { varlik: "Toplam varlık", yukumluluk: "Toplam yükümlülük", net: "NET VARLIK" };
  return (
    <div id="finans-donem-yazdir" data-finans-donem="1" style={FINANS_KAP}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <b style={{ fontSize: 15 }}>Dönem Karşılaştırma</b>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
          Karşılaştırılan tarih
          <input type="date" data-finans-donem-a="1" value={tarihA} onChange={(e) => setTarihA(e.target.value || gecenAySonu)} style={{ ...inputStyle, width: 150, padding: "5px 8px" }} />
        </label>
        <FinansSecim deger={tarihA} onDegis={setTarihA} veriAdi="data-finans-donem-hazir"
          secenekler={[[gecenAySonu, "Geçen ay sonu"], [otuzGunOnce, "30 gün önce"], [gecenYilSonu, "Geçen yıl sonu"]]} />
        <button type="button" className="btn-ghost no-print" style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 12 }}
          onClick={() => indirYazdirilabilirHTML("#finans-donem-yazdir", `Donem-Karsilastirma-${tarihA}-${b}`)}>
          <Printer size={13} /> Yazdır
        </button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {["Grup", tarihYaz(tarihA), tarihYaz(b), "Değişim", "%"].map((h, i) => (
                <th key={i} style={{ ...FINANS_HUCRE, fontSize: 11, color: "var(--erp-text-2)", textAlign: i ? "right" : "left", borderBottom: "2px solid var(--erp-text)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {taraflar.map(([taraf, baslik]) => {
              const liste = k.gruplar.filter((g) => g.taraf === taraf);
              if (!liste.length) return null;
              // Yükümlülükte artış kötü: renk yönü ters.
              const yon = taraf === "Yükümlülük" ? -1 : 1;
              return (
                <React.Fragment key={taraf}>
                  <tr><td colSpan={5} style={{ fontSize: 11, fontWeight: 800, color: "var(--erp-text-3)", paddingTop: 10 }}>{baslik}</td></tr>
                  {liste.map((g) => (
                    <tr key={g.grup} data-finans-donem-grup={g.grup}>
                      <td style={FINANS_HUCRE}>{g.grup}</td>
                      <td className="mono" style={FINANS_SAG}>{finansTL(g.a, donemNanD)}</td>
                      <td className="mono" style={FINANS_SAG}>{finansTL(g.b, donemNanD)}</td>
                      <td className="mono" style={{ ...FINANS_SAG, fontWeight: 700, color: taraf === "Bilgi" ? undefined : finansFarkRengi(g.fark, yon) }}>{finansTL(g.fark, donemNanD)}</td>
                      <td className="mono" style={{ ...FINANS_SAG, color: "var(--erp-text-2)" }}>{finansYuzde(g.yuzde, donemNanD)}</td>
                    </tr>
                  ))}
                </React.Fragment>
              );
            })}
            {k.toplamlar.map((t) => (
              <tr key={t.anahtar} data-finans-donem-toplam={t.anahtar} style={{ borderTop: "2px solid var(--erp-line)" }}>
                <td style={{ ...FINANS_HUCRE, fontWeight: 800 }}>{toplamAdi[t.anahtar]}</td>
                <td className="mono" style={{ ...FINANS_SAG, fontWeight: 700 }}>{finansTL(t.a, donemNanD)}</td>
                <td className="mono" style={{ ...FINANS_SAG, fontWeight: 700 }}>{finansTL(t.b, donemNanD)}</td>
                <td className="mono" style={{ ...FINANS_SAG, fontWeight: 800, color: finansFarkRengi(t.fark, t.anahtar === "yukumluluk" ? -1 : 1) }}>{finansTL(t.fark, donemNanD)}</td>
                <td className="mono" style={{ ...FINANS_SAG, color: "var(--erp-text-2)" }}>{finansYuzde(t.yuzde, donemNanD)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 11, color: "var(--erp-text-2)", display: "grid", gap: 2 }}>
        <span>Her iki tarih o güne kadarki hareketlerle hesaplanır. Stok ve döviz GÜNCEL fiyat/kurla değerlenir — stoktaki değişim miktar değişimidir, fiyat değişimi değil.</span>
        {yanYana && <span>"Yan yana" seçimi bu görünümde tüm defterleri birlikte sayar; defter ayırmak için Genel ya da Resmi seçin.</span>}
      </div>
    </div>
  );
}

// ---- NAKİT AKIŞI GÖRÜNÜMÜ ----------------------------------------------------------------------
const NAKIT_TURLERI = [["cekGiris", "Çek girişi", 1], ["alacak", "Alacak tahsili", 1], ["cekCikis", "Çek ödemesi", -1], ["borc", "Borç ödemesi", -1]];
function NakitAkisiGorunumu({ cariler, muhasebe, kurlar, defter, tarih, varsayilanVade, yanYana }) {
  const [aralik, setAralik] = useState("hafta");
  const [gecikmisDahil, setGecikmisDahil] = useState(true);
  const [acik, setAcik] = useState(null);
  const n = finansNakitAkisi({ cariler, muhasebe, kurlar, defter, tarih, varsayilanVade, aralik, donemSayisi: aralik === "ay" ? 6 : 8, gecikmisDahil });
  const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  const donemAdi = (d) => (d.anahtar === "gecikmis" ? "Vadesi geçmiş"
    : d.anahtar === "sonrasi" ? `${tarihYaz(d.bas)} sonrası`
    : aralik === "ay" ? `${AYLAR[+d.bas.slice(5, 7) - 1]} ${d.bas.slice(0, 4)}`
    : `${tarihYaz(d.bas).slice(0, 5)} – ${tarihYaz(d.son).slice(0, 5)}`);
  const satirlar = [n.gecikmis, ...n.donemler, n.sonrasi].filter((d) => d.anahtar !== "gecikmis" && d.anahtar !== "sonrasi" || d.kalemler.length);
  // 7b-1: gizli (NaN) hücre boş kalmaz, "gizli" yazar.
  const nanD = finansNanDurumu(n.gizli);   // 937
  const sayi = (v) => (Number.isNaN(v) ? hesaplanamazMetni(nanD) : v ? finansTL(v, nanD) : "");
  return (
    <div id="finans-nakit-yazdir" data-finans-nakit="1" style={FINANS_KAP}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <b style={{ fontSize: 15 }}>Nakit Akışı</b>
        <FinansSecim deger={aralik} onDegis={setAralik} veriAdi="data-finans-nakit-aralik" secenekler={[["hafta", "Haftalık (8 hafta)"], ["ay", "Aylık (6 ay)"]]} />
        <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12 }}>
          <input type="checkbox" data-finans-nakit-gecikmis="1" checked={gecikmisDahil} onChange={(e) => setGecikmisDahil(e.target.checked)} />
          Vadesi geçenleri bugün bekle
        </label>
        <button type="button" className="btn-ghost no-print" style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 12 }}
          onClick={() => indirYazdirilabilirHTML("#finans-nakit-yazdir", `Nakit-Akisi-${n.bugun}`)}>
          <Printer size={13} /> Yazdır
        </button>
      </div>
      <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
        <span data-finans-nakit-baslangic="1">Başlangıç (kasa + banka): <b className="mono">{finansTL(n.baslangic, nanD)}</b></span>
        {n.enDusuk && (
          <span data-finans-nakit-en-dusuk="1" style={{ color: n.enDusuk.kumulatif < 0 ? "var(--erp-warn)" : undefined }}>
            En düşük nakit: <b className="mono">{finansTL(n.enDusuk.kumulatif, nanD)}</b> ({donemAdi(n.enDusuk)}){n.enDusuk.kumulatif < 0 ? " — nakit açığı" : ""}
          </span>
        )}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              {["Dönem", ...NAKIT_TURLERI.map(([, ad]) => ad), "Net", "Birikimli nakit"].map((h, i) => (
                <th key={h} style={{ ...FINANS_HUCRE, fontSize: 11, color: "var(--erp-text-2)", textAlign: i ? "right" : "left", borderBottom: "2px solid var(--erp-text)", whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {satirlar.map((d) => (
              <React.Fragment key={d.anahtar}>
                <tr data-finans-nakit-donem={d.anahtar} onClick={() => setAcik(acik === d.anahtar ? null : d.anahtar)}
                  style={{ cursor: d.kalemler.length ? "pointer" : "default", background: d.anahtar === "gecikmis" ? "#FBF1E6" : undefined }}>
                  <td style={{ ...FINANS_HUCRE, fontWeight: 600, whiteSpace: "nowrap" }}>{donemAdi(d)}{d.kalemler.length ? <span style={{ color: "var(--erp-text-3)", fontWeight: 400 }}> · {d.kalemler.length}</span> : null}</td>
                  {NAKIT_TURLERI.map(([t, , y]) => <td key={t} className="mono" style={{ ...FINANS_SAG, color: d[t] ? (y > 0 ? "#3F7D3A" : "var(--erp-warn)") : undefined }}>{sayi(d[t])}</td>)}
                  <td className="mono" style={{ ...FINANS_SAG, fontWeight: 700, color: finansFarkRengi(d.net) }}>{finansTL(d.net, nanD)}</td>
                  <td className="mono" style={{ ...FINANS_SAG, fontWeight: 800, color: d.kumulatif < 0 ? "var(--erp-warn)" : undefined }}>
                    {d.anahtar === "gecikmis" && !gecikmisDahil ? "—" : finansTL(d.kumulatif, nanD)}
                  </td>
                </tr>
                {acik === d.anahtar && d.kalemler.length > 0 && (
                  <tr className="no-print" data-finans-nakit-kalemler={d.anahtar}>
                    <td colSpan={7} style={{ padding: "6px 8px 10px 20px", background: "var(--erp-panel)" }}>
                      {d.kalemler.map((k, i) => (
                        <div key={i} className="mono" style={{ fontSize: 11, display: "flex", gap: 10, flexWrap: "wrap" }}>
                          <span style={{ color: "var(--erp-text-3)", minWidth: 74 }}>{tarihYaz(k.vade)}</span>
                          <span style={{ minWidth: 96, color: k.tur === "cekGiris" || k.tur === "alacak" ? "#3F7D3A" : "var(--erp-warn)" }}>{(NAKIT_TURLERI.find((x) => x[0] === k.tur) || [])[1]}</span>
                          <span style={{ flex: 1, minWidth: 140 }}>{k.ad}{k.ayrinti ? <span style={{ color: "var(--erp-text-2)" }}> · {k.ayrinti}</span> : null}</span>
                          <b>{k.pb === "TRY" || k.gizli ? finansTL(k.tl, nanD) : `${k.tutar.toLocaleString("tr-TR")} ${k.pb} (${finansTL(k.tl, nanD)})`}</b>
                        </div>
                      ))}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 11, color: "var(--erp-text-2)", display: "grid", gap: 2 }}>
        <span>Girişler: portföydeki/tahsildeki alınan çekler ve açık alacaklar; çıkışlar: verilen çekler ve açık borçlar — hepsi vadesine göre. Vadesiz kalem tarih + varsayılan vade ({varsayilanVade || 0} gün). Ciro edilen ve karşılıksız çek girmez. Satıra dokununca kalemler açılır.</span>
        {n.kurYok.length > 0 && <span style={{ color: "var(--erp-warn)" }}>⚠ {n.kurYok.join(", ")} kuru yok — bu birimdeki kalemler hesaba girmedi.</span>}
        {/* 7b-1 (17 Aralık, M7b1-fk) */}
        {n.gizli && <span data-finans-nakit-gizli="1" style={{ color: "var(--erp-warn)" }}>⚠ Bazı kasa / banka hareketlerinin ya da cari bakiyelerinin tutarı bu kullanıcıya {GIZLI_HUCRE} — etkilenen dönem ve birikimli nakit {GIZLI_HUCRE}; en düşük nakit belirlenemez.</span>}
        {yanYana && <span>"Yan yana" seçimi bu görünümde tüm defterleri birlikte sayar.</span>}
      </div>
    </div>
  );
}

// ---- MALİYET FARKI GÖRÜNÜMÜ --------------------------------------------------------------------
function MaliyetFarkiGorunumu({ uretim, stok, cariler, kurlar, kurGecmisi, tarih, araProsesler }) {
  const [kapsam, setKapsam] = useState("tamamlanan");
  const [acik, setAcik] = useState(null);
  const liste = finansMaliyetFarki({ uretim, stok, cariler, kurlar, kurGecmisi, tarih, araProsesler, yalnizTamamlanan: kapsam === "tamamlanan" });
  // 7b-1 (17 Aralık, M7b1-fk): gizli satırın NaN'ı `|| 0` ile sıfırlanmaz — toplam gizli olur.
  const top = (k) => liste.reduce((t, x) => t + (Number.isNaN(x[k]) ? NaN : (x[k] || 0)), 0);
  const kartT = top("kartToplam"), gercekT = top("gercekToplam");
  const maliyetNanD = finansNanDurumu(liste.some((x) => x.gizli));   // 937: gizli satır yoksa NaN bozuk veriden
  return (
    <div id="finans-maliyet-yazdir" data-finans-maliyet="1" style={FINANS_KAP}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <b style={{ fontSize: 15 }}>Kart Maliyeti ve Gerçekleşen</b>
        <FinansSecim deger={kapsam} onDegis={setKapsam} veriAdi="data-finans-maliyet-kapsam" secenekler={[["tamamlanan", "Tamamlanan üretimler"], ["tumu", "Devam edenler dahil"]]} />
        <button type="button" className="btn-ghost no-print" style={{ marginLeft: "auto", padding: "4px 10px", fontSize: 12 }}
          onClick={() => indirYazdirilabilirHTML("#finans-maliyet-yazdir", `Maliyet-Farki-${tarih || bugunYerel()}`)}>
          <Printer size={13} /> Yazdır
        </button>
      </div>
      {liste.length > 0 && (
        <div data-finans-maliyet-ozet="1" style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
          <span>Kart: <b className="mono">{finansTL(kartT, maliyetNanD)}</b></span>
          <span>Gerçekleşen: <b className="mono">{finansTL(gercekT, maliyetNanD)}</b></span>
          <span>Fark: <b className="mono" style={{ color: finansFarkRengi(gercekT - kartT, -1) }}>{finansTL(gercekT - kartT, maliyetNanD)}</b> ({finansYuzde(Number.isNaN(kartT) || Number.isNaN(gercekT) ? NaN : kartT ? Math.round(((gercekT - kartT) / kartT) * 1000) / 10 : null, maliyetNanD)})</span>
        </div>
      )}
      <div style={{ overflowX: "auto" }}>
        {liste.length === 0 ? (
          <div style={{ fontSize: 13, color: "var(--erp-text-3)", padding: 10 }}>
            {kapsam === "tamamlanan" ? "Tamamlanmış üretim yok — \"Devam edenler dahil\" ile açık işlere bakabilirsiniz." : "Maliyet harcanmış üretim yok."}
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                {/* Sonuç sütunları önde (dar ekranda kaydırmadan görünsün), hammadde/işçilik ayrımı arkada. */}
                {["Üretim", "Adet", "Kart toplam", "Gerçekleşen", "Fark", "%", "Çift başı kart / gerçek", "Kart hammadde", "Gerçek hammadde", "Kart işçilik", "Gerçek işçilik"].map((h, i) => (
                  <th key={h} style={{ ...FINANS_HUCRE, fontSize: 11, color: "var(--erp-text-2)", textAlign: i ? "right" : "left", borderBottom: "2px solid var(--erp-text)", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {liste.map((x) => (
                <React.Fragment key={x.uretim.id}>
                  <tr data-finans-maliyet-satir={x.uretim.siparisNo || x.uretim.id} onClick={() => setAcik(acik === x.uretim.id ? null : x.uretim.id)} style={{ cursor: "pointer" }}>
                    <td style={{ ...FINANS_HUCRE, fontWeight: 600, whiteSpace: "nowrap" }}>
                      {x.uretim.siparisNo || "—"} · {x.urunAd}{x.renk ? ` · ${x.renk}` : ""}
                      {!x.tamamlandi && <span style={{ fontSize: 10, color: "var(--erp-purple)", fontWeight: 700 }}> · devam ediyor</span>}
                    </td>
                    <td className="mono" style={FINANS_SAG} title={x.tamamlandi ? "Stoğa giren çift" : "Planlanan adet"}>{x.esasAdet}{x.tamamlandi && x.planAdet && x.planAdet !== x.esasAdet ? ` / ${x.planAdet}` : ""}</td>
                    <td className="mono" style={{ ...FINANS_SAG, fontWeight: 700 }}>{finansTL(x.kartToplam, maliyetNanD)}</td>
                    <td className="mono" style={{ ...FINANS_SAG, fontWeight: 700 }}>{finansTL(x.gercekToplam, maliyetNanD)}</td>
                    <td className="mono" style={{ ...FINANS_SAG, fontWeight: 800, color: finansFarkRengi(x.fark, -1) }}>{finansTL(x.fark, maliyetNanD)}</td>
                    <td className="mono" style={{ ...FINANS_SAG, color: "var(--erp-text-2)" }}>{finansYuzde(x.farkYuzde, maliyetNanD)}</td>
                    <td className="mono" style={FINANS_SAG}>{x.birimKart == null ? "—" : `${finansTL(x.birimKart, maliyetNanD)} / ${finansTL(x.birimGercek, maliyetNanD)}`}</td>
                    <td className="mono" style={{ ...FINANS_SAG, color: "var(--erp-text-2)" }}>{finansTL(x.kartHammadde, maliyetNanD)}</td>
                    <td className="mono" style={{ ...FINANS_SAG, color: "var(--erp-text-2)" }}>{finansTL(x.gercekHammadde, maliyetNanD)}</td>
                    <td className="mono" style={{ ...FINANS_SAG, color: "var(--erp-text-2)" }}>{finansTL(x.kartIscilik, maliyetNanD)}</td>
                    <td className="mono" style={{ ...FINANS_SAG, color: "var(--erp-text-2)" }}>{finansTL(x.gercekIscilik, maliyetNanD)}</td>
                  </tr>
                  {acik === x.uretim.id && (
                    <tr className="no-print" data-finans-maliyet-kalemler={x.uretim.siparisNo || x.uretim.id}>
                      <td colSpan={11} style={{ padding: "6px 8px 10px 20px", background: "var(--erp-panel)" }}>
                        <table style={{ width: "auto", borderCollapse: "collapse" }}>
                          <thead>
                            <tr>{["Hammadde", "Kart miktar", "Gerçek miktar", "Birim fiyat", "Kart", "Gerçek", "Fark"].map((h, i) => (
                              <th key={h} style={{ ...FINANS_HUCRE, fontSize: 10, color: "var(--erp-text-2)", textAlign: i ? "right" : "left" }}>{h}</th>))}</tr>
                          </thead>
                          <tbody>
                            {x.kalemler.map((k, i) => (
                              <tr key={i} data-finans-maliyet-kalem={k.ad}>
                                <td style={{ ...FINANS_HUCRE, fontSize: 11 }}>{k.ad}{[k.renk, k.beden].filter(Boolean).length ? ` · ${[k.renk, k.beden].filter(Boolean).join(" · ")}` : ""}
                                  {k.receteDisi && <span style={{ fontSize: 10, color: "var(--erp-purple)", fontWeight: 700 }}> · reçetede yok</span>}</td>
                                <td className="mono" style={{ ...FINANS_SAG, fontSize: 11 }}>{k.kartMiktar} {k.birim}</td>
                                <td className="mono" style={{ ...FINANS_SAG, fontSize: 11 }}>{k.gercekMiktar} {k.birim}</td>
                                <td className="mono" style={{ ...FINANS_SAG, fontSize: 11 }}>{finansTL(k.birimFiyat, maliyetNanD)}</td>
                                <td className="mono" style={{ ...FINANS_SAG, fontSize: 11 }}>{finansTL(k.kartTL, maliyetNanD)}</td>
                                <td className="mono" style={{ ...FINANS_SAG, fontSize: 11 }}>{finansTL(k.gercekTL, maliyetNanD)}</td>
                                <td className="mono" style={{ ...FINANS_SAG, fontSize: 11, fontWeight: 700, color: finansFarkRengi(k.farkTL, -1) }}>{finansTL(k.farkTL, maliyetNanD)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {x.iscilikKartYok && <div style={{ fontSize: 11, color: "#B7791F", marginTop: 4 }}>⚠ Ürün kartında proses ücreti yok — kart işçiliği 0.</div>}
                        {x.kurYok && <div style={{ fontSize: 11, color: "var(--erp-warn)", marginTop: 4 }}>⚠ {x.kurYok} kuru yok — o hammaddenin fiyatı kur çevrilmeden alındı.</div>}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div style={{ fontSize: 11, color: "var(--erp-text-2)", display: "grid", gap: 2 }}>
        <span>Kart = reçete hammaddesi × adet + ürün kartındaki proses ücretleri × adet. Gerçekleşen = üretime bağlı net hammadde çıkışı + personele yazılan işçilik fişleri. İki tarafta da GÜNCEL fiyat: fark yalnız miktar ve işçilik sapmasıdır.</span>
        <span>Tamamlanan işte adet = stoğa giren çift (fire farka yansır). Devam eden işte adet = planlanan; harcama sürdüğü için fark eksi görünebilir. Satıra dokununca hammadde ayrıntısı açılır.</span>
      </div>
    </div>
  );
}
