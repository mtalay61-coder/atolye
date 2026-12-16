// BİRİM TESTİ — ESKİ YOL D1 KAPISI (E-8 / Z-5, v1.744.943; 078-fis-kes): dönem D1 iken eski STOK fişi gönderilmeden durur; para fişi ve
// D0 / bilinmeyen dönem geçer (karar sunucunun). Kural sunucunun `fis_tek_kes` (aile açık yazılır) + `stk2_eski_yol_koru` (aile ≠ para → M2003)
// birleşiminin aynası.
const { eskiYolDonemAyarla, eskiYolD1Kapali, eskiYolFisiD1Engeli } = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};
const stok = { fis: { aile: "stok", tur: "MNL" }, stok: { satirlar: [{}] } };
const para = { fis: { aile: "para", tur: "TAH" } };
const bagliStok = { fis: { aile: "para" }, bagli: { fis: { aile: "stok" } } };
eskiYolDonemAyarla(null);
bekle("dönem bilinmiyor: kapı açık", [eskiYolD1Kapali(), eskiYolFisiD1Engeli(stok)], [false, null]);
eskiYolDonemAyarla("D0");
bekle("D0: kapı açık (eski model)", [eskiYolD1Kapali(), eskiYolFisiD1Engeli(stok)], [false, null]);
eskiYolDonemAyarla("D1");
bekle("D1: kapalı", eskiYolD1Kapali(), true);
bekle("D1: stok fişi durur, ileti yeni model ekranını söyler", /yeni model/.test(eskiYolFisiD1Engeli(stok) || "") && /Hiçbir şey kaydedilmedi/.test(eskiYolFisiD1Engeli(stok)), true);
bekle("D1: para fişi geçer", eskiYolFisiD1Engeli(para), null);
bekle("D1: bağlı stok fişi taşıyan yük durur", !!eskiYolFisiD1Engeli(bagliStok), true);
bekle("D1: boş yük / ailesiz fiş — karar sunucunun", [eskiYolFisiD1Engeli(null), eskiYolFisiD1Engeli({ fis: {} })], [null, null]);
eskiYolDonemAyarla("D2");
bekle("D0 dışındaki her açık dönem kapalı sayılır", eskiYolD1Kapali(), true);
eskiYolDonemAyarla("");
bekle("boş dönem: bilinmiyor", eskiYolD1Kapali(), false);
if (hata) { console.log("BİRİM TESTİ HATA: eski yol D1"); process.exit(1); }
console.log("birim-eski-yol-d1: tamam");
