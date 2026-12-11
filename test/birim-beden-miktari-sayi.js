// BİRİM TESTİ — BEDEN MİKTARI SAYIYA (v1.744.483, denetim 467 H1)
//
// Hata: İşi Ver ekranında beden kutusu değeri metin ("4"), dokunulmamış kutu sayı (kalan). 310 `atamaHammaddeleri`
// toplamı `t + (x || 0)` ile alıyordu → 0 + "4" + "2" = "042" → reçete 0,5 × 42 = 21 m "beklenen" (elle hesap 3 m).
// Yerel 467 koşusu (test/inceleme/h1-h2-483): emir 40:6 + 41:4, İşi Ver 40=4 41=2, elle verilen boş → işe 21 m yazıldı,
// ilk teslimde deri 20 → −1. Düzeltme: değerler hesaba GİRMEDEN `bedenMiktariSayi` ile sayıya çevrilir; kural işin kaydını
// yazan 080 `uretimProsesVer` ile AYNI (parseFloat; boş / sıfır / eksi / NaN → 0, beden atılır). Beklentiler elle yazıldı.
const { bedenMiktariSayi, bedenMiktarlariSayi, bedenMiktarlariToplami, receteTuketimi } = require("./erp.cjs");

let hata = 0;
const bekle = (ad, a, b) => {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  console.log(`  ${ok ? "✓" : "✗"} ${ad}`);
  if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· çıkan:", JSON.stringify(a)); }
};

console.log("birim-beden-miktari-sayi");

// Eski formülün hatası (kanıt: yeniden üretim) — düzeltmeden bağımsız saf JS
const eskiToplam = (o) => Object.values(o).reduce((t, x) => t + (x || 0), 0);
bekle("ESKİ formül {40:\"4\",41:\"2\"} → \"042\" (birleştirme)", eskiToplam({ 40: "4", 41: "2" }), "042");
bekle("ESKİ formül karışık {40:\"4\",41:4} → \"044\"", eskiToplam({ 40: "4", 41: 4 }), "044");
bekle("ESKİ formülle reçete 0,5 × \"042\" = 21 (elle hesap 3)", receteTuketimi(0.5, eskiToplam({ 40: "4", 41: "2" })), 21);

// Tek değer
bekle("sayı 4 → 4", bedenMiktariSayi(4), 4);
bekle("metin \"4\" → 4", bedenMiktariSayi("4"), 4);
bekle("boş \"\" → 0", bedenMiktariSayi(""), 0);
bekle("undefined / null → 0", [bedenMiktariSayi(undefined), bedenMiktariSayi(null)], [0, 0]);
bekle("sıfır 0 / \"0\" → 0", [bedenMiktariSayi(0), bedenMiktariSayi("0")], [0, 0]);
bekle("eksi -2 / \"-2\" → 0 (080 eksi bedeni atar)", [bedenMiktariSayi(-2), bedenMiktariSayi("-2")], [0, 0]);
bekle("ondalık \"1.5\" → 1,5; 2.25 → 2,25", [bedenMiktariSayi("1.5"), bedenMiktariSayi(2.25)], [1.5, 2.25]);
bekle("NaN / \"abc\" / Infinity → 0", [bedenMiktariSayi(NaN), bedenMiktariSayi("abc"), bedenMiktariSayi(Infinity)], [0, 0, 0]);
bekle("\" 3 \" (boşluklu) → 3 (parseFloat, 080 ile aynı)", bedenMiktariSayi(" 3 "), 3);

// Nesne: sıfır / boş bedenler atılır, kalanlar sayı
bekle("karışık metin/sayı nesnesi", bedenMiktarlariSayi({ 40: "4", 41: 2, 42: "", 43: "0", 44: 0, 45: "1.5" }), { 40: 4, 41: 2, 45: 1.5 });
bekle("boş nesne / null", [bedenMiktarlariSayi({}), bedenMiktarlariSayi(null)], [{}, {}]);
bekle("hepsi metin → sayı", bedenMiktarlariSayi({ 40: "4", 41: "2" }), { 40: 4, 41: 2 });

// Toplam — elle hesap
bekle("toplam {40:\"4\",41:\"2\"} = 6 (eskiden \"042\")", bedenMiktarlariToplami({ 40: "4", 41: "2" }), 6);
bekle("toplam karışık {40:\"4\",41:4} = 8 (V3 durumu)", bedenMiktarlariToplami({ 40: "4", 41: 4 }), 8);
bekle("toplam boş/sıfır dahil {40:\"\",41:\"0\",42:3} = 3", bedenMiktarlariToplami({ 40: "", 41: "0", 42: 3 }), 3);
bekle("toplam ondalık {40:\"1.5\",41:\"2.5\"} = 4", bedenMiktarlariToplami({ 40: "1.5", 41: "2.5" }), 4);
bekle("toplam null = 0", bedenMiktarlariToplami(null), 0);

// Reçete — düzeltilmiş toplamla elle hesap
bekle("0,5 × toplam(40:\"4\",41:\"2\") = 3 m (V2)", receteTuketimi(0.5, bedenMiktarlariToplami({ 40: "4", 41: "2" })), 3);
bekle("0,5 × toplam(40:\"4\",41:4) = 4 m (V3)", receteTuketimi(0.5, bedenMiktarlariToplami({ 40: "4", 41: 4 })), 4);
bekle("0,125 × toplam(40:\"1.5\",41:\"0.5\") = 0,25", receteTuketimi(0.125, bedenMiktarlariToplami({ 40: "1.5", 41: "0.5" })), 0.25);

// İşi Ver ekranındaki dağıtım kuralı (310): dokunulmamış kutu = kalan (undefined), boş kutu = 0 (verilmez)
const dagit = (girisler, kalanlar) => {
  const d = {};
  for (const [b, kalan] of Object.entries(kalanlar)) { const m = bedenMiktariSayi(girisler[b] ?? kalan); if (m > 0) d[b] = m; }
  return d;
};
bekle("dokunulmamış kutular → kalan", dagit({}, { 40: 6, 41: 4 }), { 40: 6, 41: 4 });
bekle("yalnız 40 değişti (\"4\") → {40:4, 41:4}", dagit({ 40: "4" }, { 40: 6, 41: 4 }), { 40: 4, 41: 4 });
bekle("41 silindi (\"\") → yalnız 40", dagit({ 40: "4", 41: "" }, { 40: 6, 41: 4 }), { 40: 4 });
bekle("41 sıfır → yalnız 40", dagit({ 41: "0" }, { 40: 6, 41: 4 }), { 40: 6 });

console.log(hata ? "SONUÇ: HATA" : "SONUÇ: tamam");
process.exit(hata);
