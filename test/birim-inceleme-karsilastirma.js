// BİRİM TESTİ — PARK DÖNÜŞÜ SÜRÜM KORUMASI + İNCELEME KARŞILAŞTIRMASI (1.744.944, K-E4-1; YALNIZ YEREL)
//
// Kullanıcı (17 Aralık): "Park dönüşünde mevcut sürüm/alan karşılaştırmalı yazma korumasını kullan. Yeni bir çakışma sistemi kurma. …
// Yetki geri gelmesi, eski kaydı koşulsuz yazma izni sayılmasın. İncelemede kullanıcıya kendi değişikliğiyle güncel sunucu değeri
// gösterilsin; güncel yetkisinin görmesine izin vermediği alan açılmasın."
//   P — 049 `parkSurumleriniUygula`: sürüm haritası buluttan GÜNCEL sürümle yüklendikten sonra geri konan yazım defterinin BEKLENEN
//       sürümü (yalnız defterde "yaz" olan kayıt) haritaya geri konur — koşullu yazma aradaki değişikliği ezmez (025 mevcut işlevi).
//   K — 030 `incelemeKarsilastirmasi`: alan alan fark; fiyat / tutar ve gizli işaretli alan görme yoksa karşılaştırılmaz bile.
const bellek = {};
global.window = global.window || {};
global.window.localStorage = {
  getItem: (k) => (k in bellek ? bellek[k] : null), setItem: (k, v) => { bellek[k] = String(v); }, removeItem: (k) => { delete bellek[k]; },
};
global.localStorage = global.window.localStorage;
const E = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); } };

console.log("P — park dönüşünde beklenen sürüm");
// Bulut okuması: s1 sunucuda sürüm 2 (aradan başka yazma geçti), s2 sürüm 5. Yazım defteri o anda BOŞ (park henüz geri konmadı).
E.surumleriYukle("siparisler", [{ id: "s1", surum: 2 }, { id: "s2", surum: 5 }]);
bekle("P1 yükleme anında güncel sürüm", E.surumHaritasi("siparisler").get("s1"), 2);
// Park geri kondu: s1 ve s2 için son denemenin beklenen sürümü 1 / 4; defterde yalnız s1 "yaz" (s2 artık bekleyen değil).
bellek["bekleyen:yazim"] = JSON.stringify({ siparisler: { s1: { beklenen: 1, yz: "yz-park", oz: "o1", zaman: 1 }, s2: { beklenen: 4, yz: "yz-x", oz: "o2", zaman: 1 } } });
bellek["bekleyen:kayitlar"] = JSON.stringify({ siparisler: { ana: { s1: "yaz" }, cocuk: {} } });
bekle("P2 uygulanan kayıt sayısı", E.parkSurumleriniUygula(), 1);
bekle("P3 s1 beklenen sürüme döndü (koşul 1 → sunucu 2 ise yazma tutmaz, yazım kimliğine sorulur)", E.surumHaritasi("siparisler").get("s1"), 1);
bekle("P4 defterde 'yaz' olmayan s2 güncel sürümde kalır", E.surumHaritasi("siparisler").get("s2"), 5);
delete bellek["bekleyen:yazim"];
bekle("P5 yazım defteri yoksa hiçbir şey değişmez", E.parkSurumleriniUygula(), 0);
bellek["bekleyen:yazim"] = "bozuk{";
bekle("P6 bozuk yazım defteri hata atmaz", E.parkSurumleriniUygula(), 0);
delete bellek["bekleyen:yazim"]; delete bellek["bekleyen:kayitlar"];

console.log("K — inceleme karşılaştırması");
const kalem = (id, miktar, ek) => ({ id, urunAd: "Bot", renk: "Siyah", beden: id === "k1" ? "40" : "41", miktar, birimFiyat: 100, paraBirimi: "TRY", ...ek });
const yerel = { id: "s", siparisNo: "S-1", tip: "Satış", durum: "Bekliyor", not: "", kalemler: [kalem("k1", 12), kalem("k2", 10)] };
const sunucu = { id: "s", siparisNo: "S-1", tip: "Satış", durum: "Bekliyor", not: "", kalemler: [kalem("k1", 14), kalem("k2", 10)] };
bekle("K1 aynı alan (miktar 12 / 14) gösterilir", E.incelemeKarsilastirmasi("siparisler", yerel, sunucu, true),
  { satirlar: [{ alan: "kalem Bot · Siyah · 40: miktar", yerel: "12", sunucu: "14" }], gizliVar: false });
const yerelF = { ...yerel, kalemler: [kalem("k1", 12, { birimFiyat: 90 }), kalem("k2", 10)] };
bekle("K2 fiyat farkı görme VARSA gösterilir", E.incelemeKarsilastirmasi("siparisler", yerelF, sunucu, true).satirlar.map((x) => x.alan).sort(),
  ["kalem Bot · Siyah · 40: birim fiyat", "kalem Bot · Siyah · 40: miktar"]);
const k3 = E.incelemeKarsilastirmasi("siparisler", yerelF, sunucu, false);
bekle("K3 görme YOKSA fiyat karşılaştırılmaz (değer de 'farklı' bilgisi de yok), not işareti var", k3,
  { satirlar: [{ alan: "kalem Bot · Siyah · 40: miktar", yerel: "12", sunucu: "14" }], gizliVar: true });
bekle("K4 metinde fiyat değeri hiç geçmez", JSON.stringify(k3).includes("90") || JSON.stringify(k3).includes("100"), false);
const sunucuGizli = { ...sunucu, kalemler: [{ ...kalem("k1", 14), birimFiyat: undefined, gizliAlanlar: ["fiyat"] }, kalem("k2", 10)] };
bekle("K5 sunucu satırı fiyatı gizli işaretliyse görme olsa da karşılaştırılmaz", E.incelemeKarsilastirmasi("siparisler", yerel, sunucuGizli, true),
  { satirlar: [{ alan: "kalem Bot · Siyah · 40: miktar", yerel: "12", sunucu: "14" }], gizliVar: true });
const sunucuNot = { ...sunucu, not: "acil", kalemler: [kalem("k1", 12), kalem("k2", 10)] };
bekle("K6 farklı alan (not) değişmiş, miktar aynı → yalnız not satırı", E.incelemeKarsilastirmasi("siparisler", yerel, sunucuNot, true).satirlar,
  [{ alan: "not", yerel: "boş", sunucu: "acil" }]);
bekle("K7 kalem yalnız bir yanda → var / yok", E.incelemeKarsilastirmasi("siparisler", yerel, { ...sunucu, kalemler: [kalem("k1", 12)] }, true).satirlar,
  [{ alan: "kalem Bot · Siyah · 41", yerel: "var", sunucu: "yok" }]);
bekle("K8 fark yoksa boş", E.incelemeKarsilastirmasi("siparisler", yerel, yerel, true), { satirlar: [], gizliVar: false });
bekle("K9 öteki tablo: mali alan görme yoksa atlanır, ad alanı gösterilir",
  E.incelemeKarsilastirmasi("urunler", { id: "u", ad: "Bot", alisFiyati: 5 }, { id: "u", ad: "Bot Deri", alisFiyati: 6 }, false),
  { satirlar: [{ alan: "ad", yerel: "Bot", sunucu: "Bot Deri" }], gizliVar: true });
bekle("K10 aynı değer farklı biçimde (boş kur nesnesi / \"{}\" metni, anahtar sırası) fark sayılmaz",
  E.incelemeKarsilastirmasi("siparisler", { ...yerel, kayitKurlari: {}, ek: { b: 1, a: 2 } }, { ...yerel, kayitKurlari: "{}", ek: { a: 2, b: 1 } }, true),
  { satirlar: [], gizliVar: false });
bekle("K11 gerçek kur farkı yine gösterilir", E.incelemeKarsilastirmasi("siparisler", { ...yerel, kayitKurlari: { USD: 30 } }, { ...yerel, kayitKurlari: "{\"USD\":31}" }, true).satirlar.length, 1);

console.log(hata ? "\nHATA" : "\nTAMAM");
process.exit(hata);
