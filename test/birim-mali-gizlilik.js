// BİRİM TESTİ — 7-0b-1 mali gizlilik istemci yardımcıları (YALNIZ YEREL, 1.744.925)
//
// Kullanıcı (15 Aralık): "Önbellek temizliğinde önemli ayrım: yeniden okunabilir mali önbellek silinebilir; bekleyen yazmalar ve
// sonucu belirsiz işlemler silinmesin. Sahiplerine bağlı korunsun, başka kullanıcıya içerikleri gösterilmesin."
//   Y — yerelMaliKarar: kullanıcı değişimi / görme daralması + maskeli yol görüldü → bekleyen yoksa "sil", varsa "maskele" (1.744.926: genel
//       bekleyen sahipliği — birim-bekleyen-sahip — başkasının demetini ÖNCE park eder; canlıda kalan bekleyen şimdiki kullanıcınındır, mali
//       kopyası silinmez, şimdiki görmeye göre maskelenir); aynı kullanıcı → "tut";
//       maskeli yol hiç görülmediyse (bayrak kapalı) HİÇBİR şey silinmez (bugünkü davranış aynen).
//   G — maliAlanGizliMi / maliTipGizliMi: sunucunun gizliAlanlar işaretleri (DB adı, uygulama adı, kısmi [Alış]/[Satış]).
//   F — urunKaynakFiyati + fiyatListesiTablosu: gizli tip "gizli" yazar; 0 ya da boş YAZMAZ (240 §9.1 sözleşmesi gizli ≠ 0 ≠ boş).
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };

console.log("Y — yerel mali kopya kararı");
// Y bölümü A / S mantığını sınar: etiketler 955 biçiminde (cari: 1, ucret: 1). Eski biçimlerin "C vardı" / "U vardı" varsayımı Y2 / Y3'te.
const K = (kullanici, gor, maskeli) => ({ firma: "f1", kullanici, gor, maskeli, cari: 1, ucret: 1 });
// 937: cari ailesi (cari:data, muhasebe:data, fisdefter:data) da kararda — bekleyen yoksa "sil", varsa "park" (demet sahibine + görmesine bağlı).
// 7b-2 (939): `siparis:data` (sipariş kalem fiyatı) aynı aileye katıldı — aynı park / sil kararını alır.
const CARI3 = (v) => ({ "cari:data": v, "muhasebe:data": v, "fisdefter:data": v, "siparis:data": v, "teklif:data": v, "fatura:data": v });   // 7b-3: teklif / fatura yerel kopyaları da aile (M7b3)
const tut = { "stok:items": "tut", "cop:data": "tut", ...CARI3("tut") };
const sil = { "stok:items": "sil", "cop:data": "sil", ...CARI3("sil") };
bekle("bayrak kapalı (maskeli görülmedi), kullanıcı değişti → tut (bugünkü davranış)", E.yerelMaliKarar(K("a", "AS", false), K("b", "", false), {}, {}, {}), tut);
bekle("aynı kullanıcı, aynı görme, maskeli → tut", E.yerelMaliKarar(K("a", "S", true), K("a", "S", true), {}, {}, {}), tut);
bekle("aynı kullanıcı, görme GENİŞLEDİ → tut", E.yerelMaliKarar(K("a", "S", true), K("a", "AS", true), {}, {}, {}), tut);
bekle("aynı kullanıcı, görme DARALDI (AS → S) → sil", E.yerelMaliKarar(K("a", "AS", true), K("a", "S", true), {}, {}, {}), sil);
bekle("aynı kullanıcı, görme bilinmiyor (? ) → sil", E.yerelMaliKarar(K("a", "S", true), K("a", "?", true), {}, {}, {}), sil);
bekle("Yönetici → hic (maskeli) → sil", E.yerelMaliKarar(K("y", "AS", false), K("h", "", true), {}, {}, {}), sil);
bekle("eski etiket yok + maskeli → sil (bir kez temizlik)", E.yerelMaliKarar(null, K("h", "", true), {}, {}, {}), sil);
bekle("kullanıcı değişti, stok:items bekleyen yazma var → stok maskele, çöp sil",
  E.yerelMaliKarar(K("y", "AS", true), K("h", "", true), { "stok:items": { ts: 1 } }, {}, {}), { "stok:items": "maskele", "cop:data": "sil", ...CARI3("sil") });
bekle("kullanıcı değişti, urunler bekleyen kayıt var → stok maskele",
  E.yerelMaliKarar(K("y", "AS", true), K("h", "", true), {}, { urunler: [{ id: "u1" }] }, {}), { "stok:items": "maskele", "cop:data": "sil", ...CARI3("sil") });
bekle("kullanıcı değişti, cop inceleme (belirsiz) var → çöp maskele",
  E.yerelMaliKarar(K("y", "AS", true), K("h", "", true), {}, {}, { cop: { c1: {} } }), { "stok:items": "sil", "cop:data": "maskele", ...CARI3("sil") });
bekle("boş inceleme nesnesi bekleyen sayılmaz → sil",
  E.yerelMaliKarar(K("y", "AS", true), K("h", "", true), {}, {}, { cop: {} }), sil);

console.log("Y2 — cari ailesi (7b-1, 937)");
const ESKI = (kullanici, gor, maskeli) => ({ firma: "f1", kullanici, gor, maskeli });   // 936 biçimi: cari işareti yok
const K2 = (kullanici, gor, maskeli) => ({ firma: "f1", kullanici, gor, maskeli, cari: 1, ucret: 1 });
bekle("aynı kullanıcı, cari görme KALDIRILDI (CAS → AS), cari:data bekliyor → cari ailesi park, ürün sil",
  E.yerelMaliKarar(K2("a", "CAS", true), K2("a", "AS", true), { "cari:data": { ts: 1 } }, {}, {}), { "stok:items": "sil", "cop:data": "sil", ...CARI3("park") });
bekle("aynı kullanıcı, cari görme kaldırıldı, bekleyen yok → hepsi sil", E.yerelMaliKarar(K2("a", "CAS", true), K2("a", "AS", true), {}, {}, {}), sil);
bekle("aynı kullanıcı, görme aynı (CA), cari bekliyor → tut", E.yerelMaliKarar(K2("a", "CA", true), K2("a", "CA", true), { "cari:data": { ts: 1 } }, {}, {}), tut);
bekle("belirsiz fiş doğrulaması bekliyor → cari ailesi park",
  E.yerelMaliKarar(K2("a", "CAS", true), K2("a", "S", true), {}, {}, {}, true), { "stok:items": "sil", "cop:data": "sil", ...CARI3("park") });
bekle("muhasebe kayıt defterinde → park", E.yerelMaliKarar(K2("a", "C", true), K2("a", "", true), {}, { muhasebe: {} }, {})["muhasebe:data"], "park");
bekle("cari işaretsiz ESKİ etiket (936: 'AS') + şimdi 'AS' → cari VARDI sayılır → daralma → sil",
  E.yerelMaliKarar(ESKI("a", "AS", true), K2("a", "AS", true), {}, {}, {}), sil);
// 955: işaretsiz eski etiket ücreti de izlemiyordu → "U vardı" sayılır; şimdi U yoksa daralma (bir kez sil), U varsa tut.
bekle("cari işaretsiz eski etiket 'AS', şimdi 'CASU' → tut", E.yerelMaliKarar(ESKI("a", "AS", true), K2("a", "CASU", true), {}, {}, {}), tut);
bekle("cari işaretsiz eski etiket 'AS', şimdi 'CAS' (ücret görmüyor) → U daraldı → sil", E.yerelMaliKarar(ESKI("a", "AS", true), K2("a", "CAS", true), {}, {}, {}), sil);
bekle("park sahibi adı: kullanıcı~görme", E.maliParkSahibi("u@x", "CA"), "u@x~CA");
bekle("park sahibi: görme bilinmiyor, ücret ölçülmedi → en geniş (CASU, 955)", E.maliParkSahibi("u@x", "?"), "u@x~CASU");
// 959 (K22 son aday): içerikte ücret değeri yoksa U istenmez — ücret görmeyen sahip kendi parkını geri alabilsin; ücretli içerikte U kalır.
bekle("park sahibi: görme bilinmiyor, içerikte ücret değeri yok → CAS (959)", E.maliParkSahibi("u@x", "?", false), "u@x~CAS");
bekle("park sahibi: görme bilinmiyor, içerikte ücret değeri var → CASU (959)", E.maliParkSahibi("u@x", "?", true), "u@x~CASU");
bekle("park sahibi: görme biliniyor → ücret bakılmaz (959)", E.maliParkSahibi("u@x", "A", true), "u@x~A");
bekle("geri koyma: ücretsiz bilinmeyen park, CAS sahip → evet (959)", E.maliParkGeriKonurMu(E.maliParkSahibi("u@x", "?", false).split("~")[1], "CAS"), true);
bekle("ürün ücret değeri: proses ücreti var → evet (959)", E._urunUcretDegeriVar({ id: "u", prosesUcretleri: { p1: 3 } }), true);
bekle("ürün ücret değeri: alan yok (maskeli) → hayır (959)", E._urunUcretDegeriVar({ id: "u", __gizliAlanlar: ["proses_ucretleri"] }), false);
bekle("geri koyma: CA parkı, şimdi CAS → evet", E.maliParkGeriKonurMu("CA", "CAS"), true);
bekle("geri koyma: CA parkı, şimdi A → hayır", E.maliParkGeriKonurMu("CA", "A"), false);
bekle("geri koyma: şimdi bilinmiyor → hayır", E.maliParkGeriKonurMu("C", "?"), false);
bekle("geri koyma: boş görme parkı (yetkisiz yapılmış) → her görmede evet", E.maliParkGeriKonurMu("", ""), true);

console.log("Y3 — ücret görme «U» (7a, 955)");
const K937 = (kullanici, gor, maskeli) => ({ firma: "f1", kullanici, gor, maskeli, cari: 1 });   // 937–954 biçimi: ücret işareti yok
bekle("aynı kullanıcı, ücret görmesi KALDIRILDI (CASU → CAS) → sil", E.yerelMaliKarar(K("a", "CASU", true), K("a", "CAS", true), {}, {}, {}), sil);
bekle("aynı kullanıcı, CASU → CASU → tut", E.yerelMaliKarar(K("a", "CASU", true), K("a", "CASU", true), {}, {}, {}), tut);
bekle("ücret işaretsiz 937 etiketi 'CAS', şimdi 'CAS' → U vardı sayılır → sil (bir kez)", E.yerelMaliKarar(K937("a", "CAS", true), K("a", "CAS", true), {}, {}, {}), sil);
bekle("ücret işaretsiz 937 etiketi 'CAS', şimdi 'CASU' → tut", E.yerelMaliKarar(K937("a", "CAS", true), K("a", "CASU", true), {}, {}, {}), tut);
bekle("ücret daraldı, stok:items bekliyor → maskele", E.yerelMaliKarar(K("a", "ASU", true), K("a", "AS", true), { "stok:items": { ts: 1 } }, {}, {})["stok:items"], "maskele");
bekle("görme özeti: Yönetici → CASU", E.kullaniciMaliGormeOzeti({ rol: "Yönetici" }), "CASU");
bekle("görme özeti: ucret.gor → U", E.kullaniciMaliGormeOzeti({ rol: "Kullanıcı", yetkiler: { fiyat: { alisGor: true }, ucret: { gor: true } } }), "AU");
bekle("görme özeti: ucret.tanimla tek başına → U yok", E.kullaniciMaliGormeOzeti({ rol: "Kullanıcı", yetkiler: { ucret: { tanimla: true } } }), "");
bekle("geri koyma: CASU parkı, şimdi CAS → hayır", E.maliParkGeriKonurMu("CASU", "CAS"), false);

console.log("G — gizli alan tanıma");
const tam = { id: "u", gizliAlanlar: ["alis_fiyati", "satis_fiyati", "fiyat_kurallari", "ek.ekFiyatlar", "ek.fiyatGecmisi"] };
const kismi = { id: "u", satisFiyati: 10, gizliAlanlar: ["alis_fiyati", "fiyat_kurallari[Alış]", "ek.ekFiyatlar[Alış]"] };
bekle("tam gizli: alış", E.maliAlanGizliMi(tam, "alisFiyati"), true);
bekle("tam gizli: satış", E.maliAlanGizliMi(tam, "satisFiyati"), true);
bekle("kısmi: alış gizli", E.maliAlanGizliMi(kismi, "alisFiyati"), true);
bekle("kısmi: satış görünür", E.maliAlanGizliMi(kismi, "satisFiyati"), false);
bekle("kısmi: Alış tipi gizli", E.maliTipGizliMi(kismi, "Alış"), true);
bekle("kısmi: Satış tipi görünür", E.maliTipGizliMi(kismi, "Satış"), false);
bekle("işaretsiz kayıt: gizli değil", E.maliAlanGizliMi({ id: "u", alisFiyati: 0 }, "alisFiyati"), false);
bekle("uygulama adıyla işaret de tanınır", E.maliAlanGizliMi({ gizliAlanlar: ["satisFiyati"] }, "satisFiyati"), true);

console.log("F — fiyat listesi / Excel hücresi");
const kaynaklar = E.fiyatListesiKaynaklari([{ id: "g1", ad: "Toptan", tip: "Satış", paraBirimi: "TRY" }, { id: "g2", ad: "Tedarik", tip: "Alış", paraBirimi: "TRY" }]);
const ks = (key) => kaynaklar.find((k) => k.key === key);
const uKismi = { id: "u", ad: "Bot", satisFiyati: 120, fiyatKurallari: [{ tip: "Satış", grupId: "g1", fiyat: 99 }], gizliAlanlar: ["alis_fiyati", "fiyat_kurallari[Alış]"] };
bekle("genel alış gizli → gizli:true, fiyat null", E.urunKaynakFiyati(uKismi, ks("__genelAlis")), { fiyat: null, paraBirimi: "TRY", gizli: true });
bekle("alış grubu gizli → gizli:true", E.urunKaynakFiyati(uKismi, ks("g2")).gizli, true);
bekle("genel satış görünür → 120", E.urunKaynakFiyati(uKismi, ks("__genelSatis")).fiyat, 120);
bekle("satış grubu görünür → gizli değil", !!E.urunKaynakFiyati(uKismi, ks("g1")).gizli, false);
const uAcik = { id: "v", ad: "Terlik", alisFiyati: 0 };
bekle("işaretsiz, alış 0 → gizli değil (gerçekten fiyatsız)", !!E.urunKaynakFiyati(uAcik, ks("__genelAlis")).gizli, false);
const t = E.fiyatListesiTablosu([
  { urun: uKismi, gizli: true, fiyat: null, paraBirimi: "TRY", yeni: null },
  { urun: uAcik, gizli: false, fiyat: null, paraBirimi: "TRY", yeni: null },
], { kaynak: ks("__genelAlis"), ozelAlanlar: [], islemAktif: true });
const son3 = (r) => r.slice(-3);
bekle("gizli satır: fiyat 'gizli', P.B. boş, yeni 'gizli'", son3(t.satirlar[0]), ["gizli", "", "gizli"]);
bekle("fiyatsız (gizli değil) satır: boş kalır", son3(t.satirlar[1]), ["", "TRY", ""]);
bekle("GIZLI_HUCRE sabiti", E.GIZLI_HUCRE, "gizli");

console.log("Y2b — park birleştirerek geri koyma (937)");
{
  const B = E.maliParkBirlestir;
  const y = (o) => JSON.stringify(o);
  const r1 = B({ "bekleyen:yazma": y({ "tanimlar:data": { ts: 9 } }) }, { "bekleyen:yazma": y({ "tanimlar:data": { ts: 1 }, "cari:data": { ts: 2 } }) });
  bekle("canlı yalnız Tanımlar, park cari → birleşir, Tanımlar canlıdan", [r1.cakisma, JSON.parse(r1.defter["bekleyen:yazma"])], [[], { "tanimlar:data": { ts: 9 }, "cari:data": { ts: 2 } }]);
  const r2 = B({ "bekleyen:yazma": y({ "cari:data": { ts: 5 } }) }, { "bekleyen:yazma": y({ "cari:data": { ts: 2 } }) });
  bekle("aynı tablo iki yanda farklı → çakışma", r2.cakisma, ["bekleyen:yazma/cari:data"]);
  const r3 = B({ "bekleyen:kayitlar": y({ cariler: { a: 1 } }) }, { "bekleyen:kayitlar": y({ cariler: { b: 2 } }) });
  bekle("kayıt defteri: farklı kimlikler birleşir", [r3.cakisma, JSON.parse(r3.defter["bekleyen:kayitlar"])], [[], { cariler: { a: 1, b: 2 } }]);
  const r4 = B({ "bekleyen:kayitlar": y({ cariler: { a: 1 } }) }, { "bekleyen:kayitlar": y({ cariler: { a: 2 } }) });
  bekle("kayıt defteri: aynı kimlik farklı → çakışma", r4.cakisma, ["bekleyen:kayitlar/cariler/a"]);
  bekle("Tanımlar tabanı iki yanda farklı → canlı tutulur", [B({ "tanimlar:bekleyen-taban": y({ kullanicilar: [1] }) }, { "tanimlar:bekleyen-taban": y({ kullanicilar: [2] }) }).cakisma,
    B({ "tanimlar:bekleyen-taban": "C" }, { "tanimlar:bekleyen-taban": "P" }).defter["tanimlar:bekleyen-taban"]], [[], "C"]);
  bekle("JSON olmayan farklı değer → çakışma", B({ "fis:dogrulanacak": "x" }, { "fis:dogrulanacak": "y" }).cakisma, ["fis:dogrulanacak"]);
  bekle("bildirim: geri konamadı içerik taşımaz", /çakıştığı için geri konamadı/.test(E.maliParkBildirimi({ geriKonamadi: ["bekleyen:yazma/cari:data"], bekleyenMaliPark: 1 })), true);
}
console.log("Y3 — rol şablonu açık izinleri korur (937)");
{
  const M = ["tanimlar", "stok", "uretim", "siparis", "cari", "fisler", "muhasebe"];
  const eski = { cari: { goruntuleme: true, silme: true }, stok: { goruntuleme: false, kabulOnay: true }, fiyat: { cariGor: true, alisGor: false, satisGor: true }, ucret: { gor: true } };
  const b = E.rolSablonuIzinBirlestir(eski, E.rolYetkileriKur("Üretim", M), M);
  bekle("fiyat nesnesi olduğu gibi kalır", b.yetkiler.fiyat, { cariGor: true, alisGor: false, satisGor: true });
  bekle("modül dışı ucret kalır", b.yetkiler.ucret, { gor: true });
  bekle("stok ek anahtarı (Stk2) kalır", b.yetkiler.stok.kabulOnay, true);
  bekle("modül standart kutusu şablondan gelir (cari.silme eski true, şablonda yok → false)", b.yetkiler.cari.silme, E.rolYetkileriKur("Üretim", M).cari.silme);
  bekle("korunan liste yalnız AÇIK izinler", b.korunan.sort(), ["fiyat.cariGor", "fiyat.satisGor", "stok.kabulOnay", "ucret.gor"]);
  bekle("eski yetki yok → yalnız şablon, korunan boş", E.rolSablonuIzinBirlestir(undefined, { cari: { goruntuleme: true } }, M), { yetkiler: { cari: { goruntuleme: true } }, korunan: [] });
}

console.log(hata ? "BİRİM mali-gizlilik: HATA" : "BİRİM mali-gizlilik: TEMİZ");
process.exit(hata);
