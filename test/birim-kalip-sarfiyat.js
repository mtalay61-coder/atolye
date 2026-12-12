// BİRİM TESTİ — KALIP SARFİYATI (v1.744.487, src/158). Deri Studio projesi → parça alanı → reçete kartı / pozisyon → beden beden miktar.
//   1. Okuma: yalnız kesim sınırı (enabled) parçalar; alan çizgiden (shoelace), mm ölçeği; 1 adet → 2 (tahmini); uyarılar tekilleşir.
//   2. Otomatik eşleme: "DERİ · RENK 2" → deri kartının 2. pozisyonu; SUNGER-4MM / 8MM doğru süngere.
//   3. Hesap: desi ve metre (top eni) birimi; beden çarpanı (1+g)^(2Δ); verim; tek renkli modelde 2. renk parçaları 1. renk satırına.
//   4. Uygula: yalnız miktar, yalnız değişen satır; kimlik / sıra / kullanılmaz satır aynen.
const E = require("./erp.cjs");
let hata = 0;
const bekle = (ad, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log(`  ${ok ? "✓" : "✗"} ${ad}`); if (!ok) { hata = 1; console.log("    beklenen:", JSON.stringify(b), "· gelen:", JSON.stringify(a)); } };

// 100 × 50 mm dikdörtgen = 5000 mm²; 20 × 10 = 200 mm² (iç çizgi, sayılmaz).
const dik = (x, y, w, h) => [{ x, y, b: 0 }, { x: x + w, y, b: 0 }, { x: x + w, y: y + h, b: 0 }, { x, y: y + h, b: 0 }];
const proje = {
  schema: 4, source: "Deneme.dxf", settings: { mm: 1, baseSize: 37, growth: 2.5 },
  warnings: ["Açık kontur: 99", "Açık kontur: 99", "20 POINT ölçülmedi."],
  parts: [
    { id: "a", name: "D1 · 1", block: "D1", material: "DERİ", enabled: true, qty: 1, area: 1, vertices: dik(0, 0, 100, 50) },
    { id: "b", name: "D1 · 2", block: "D1", material: "DERİ", enabled: false, qty: 1, vertices: dik(0, 0, 20, 10) },
    { id: "c", name: "R2 · 3", block: "R2-1", material: "DERİ · RENK 2", enabled: true, qty: 1, vertices: dik(0, 0, 20, 50) },
    { id: "d", name: "S4", block: "SUNGER-4MM", material: "SÜNGER", enabled: true, qty: 2, vertices: dik(0, 0, 10, 10) },
    { id: "e", name: "S8", block: "SUNGER-8MM", material: "SÜNGER", enabled: true, qty: 1, vertices: dik(0, 0, 10, 20) },
    { id: "f", name: "A", block: "A1", material: "ASTAR", enabled: true, qty: 1, vertices: dik(0, 0, 100, 100) },
  ],
};
const o = E.kalipProjesiOku(JSON.stringify(proje));
bekle("kesim parçaları (iç çizgi atlanır)", o.parcalar.map((p) => p.id), ["a", "c", "d", "e", "f"]);
bekle("alan çizgiden (dosyadaki 1 değil)", o.parcalar[0].alan, 5000);
bekle("1 adet → 2 tahmini, 2 adet aynen", o.parcalar.map((p) => [p.adet, p.adetTahmini]), [[2, true], [2, true], [2, false], [2, true], [2, true]]);
bekle("uyarılar tekilleşir", o.uyarilar, ["Açık kontur: 99 (2 kez)", "20 POINT ölçülmedi."]);
bekle("ana beden / büyüme", [o.anaBeden, o.buyume, o.icCizgi], [37, 2.5, 1]);
bekle("JSON değil", E.kalipProjesiOku("x").hata, "Dosya okunamadı — JSON değil");
bekle("ölçek: çizim birimi cm (mm=10)", E.kalipProjesiOku(JSON.stringify({ ...proje, settings: { mm: 10 } })).parcalar[0].alan, 500000);

// Reçete: deri kartı (1. / 2. Renk), iki sünger, astar (metre). İki model rengi: kombinasyon "1004 - Kırmızı/Bej" ve tek renk "Siyah".
const stok = [
  { id: "hd", ad: "DERİ NAPA", birim: "Desi" },
  { id: "h4", ad: "4 MM SÜNGER", birim: "m²" },
  { id: "h8", ad: "8 MM SÜNGER", birim: "m2", kesimVerimi: 100 },
  { id: "ha", ad: "ASTAR KUMAŞ", birim: "metre", topEni: 140, kesimVerimi: 100 },
];
const R = [];
let n = 0;
const sat = (hm, mr, mb, aciklama, eklemeId, ek = {}) => R.push({ id: `r${++n}`, hammaddeUrunId: hm.id, hammaddeAd: hm.ad, birim: hm.birim, mamulRenk: mr,
  mamulBeden: mb, renk: "X", beden: "Standart", miktar: 1, proses: "Kesim", aciklama, eklemeId, ...ek });
["37", "39"].forEach((b) => {
  sat(stok[0], "1004 - Kırmızı/Bej", b, "1. Renk", "e1");
  sat(stok[0], "1004 - Kırmızı/Bej", b, "2. Renk", "e1");
  sat(stok[0], "Siyah", b, "1. Renk", "e1");
  sat(stok[1], "Siyah", b, "", "e2");
  sat(stok[2], "Siyah", b, "", "e3");
  sat(stok[3], "Siyah", b, "", "e4");
});
sat(stok[3], "1004 - Kırmızı/Bej", "37", "", "e4", { kullanilmaz: true, miktar: 0 });
const urun = { id: "m", ad: "Model", recete: R, variants: [] };
const hedefler = E.kalipHedefleri(R);
bekle("hedef kartlar ve pozisyonlar", hedefler.map((h) => [h.hammaddeAd, h.pozisyonlar]),
  [["DERİ NAPA", [1, 2]], ["4 MM SÜNGER", []], ["8 MM SÜNGER", []], ["ASTAR KUMAŞ", []]]);
const esli = E.kalipOtomatikEsle(o.parcalar, hedefler);
const kartAd = (k) => (hedefler.find((h) => h.kart === k) || {}).hammaddeAd;
bekle("otomatik eşleme (kart · pozisyon)", esli.map((p) => [p.id, kartAd(p.kart), p.poz]),
  [["a", "DERİ NAPA", 1], ["c", "DERİ NAPA", 2], ["d", "4 MM SÜNGER", 0], ["e", "8 MM SÜNGER", 0], ["f", "ASTAR KUMAŞ", 0]]);

bekle("beden çarpanı 37→39", Math.round(E.kalipBedenCarpani("39", 37, 2.5) * 1e6) / 1e6, Math.round(Math.pow(1.025, 4) * 1e6) / 1e6);
bekle("beden çarpanı: sayı olmayan / Tüm Bedenler", [E.kalipBedenCarpani("S", 37, 2.5), E.kalipBedenCarpani("Tüm Bedenler", 37, 2.5)], [null, 1]);
bekle("birimler", ["Desi", "m²", "Ayak", "metre", "adet"].map((b) => (E.kalipBirimBilgisi(b) || {}).tur || null), ["alan", "alan", "alan", "uzunluk", null]);
bekle("varsayılan verim (deri / diğer / kartta)", [E.kalipVerimi(stok[0]), E.kalipVerimi(stok[1]), E.kalipVerimi(stok[2])].map((v) => [v.verim, v.varsayilan]),
  [[80, true], [90, true], [100, false]]);

const kalip = { anaBeden: 37, buyume: 2.5, parcalar: esli };
const h = E.kalipSarfiyatHesapla(urun, kalip, stok);
const bul = (hm, mr, mb, poz) => h.satirlar.find((s) => { const r = R.find((x) => x.id === s.id); return r.hammaddeUrunId === hm && s.mamulRenk === mr && s.mamulBeden === mb && s.poz === poz; });
// Deri 1. renk (kombinasyon) 37: 5000×2 = 10000 mm² ÷ 0,80 = 12500 mm² = 1,25 desi.
bekle("deri 1. renk, kombinasyon, 37", bul("hd", "1004 - Kırmızı/Bej", "37", 1).oneri, 1.25);
// 2. renk: 20×50×2 = 2000 ÷ 0,8 = 2500 = 0,25 desi.
bekle("deri 2. renk, kombinasyon, 37", bul("hd", "1004 - Kırmızı/Bej", "37", 2).oneri, 0.25);
// Tek renk: 2. renk parçaları 1. renk satırına: 12000 ÷ 0,8 = 15000 = 1,5 desi.
bekle("deri tek renk: 2. renk parçaları dahil", bul("hd", "Siyah", "37", 1).oneri, 1.5);
bekle("deri tek renk 39 = 1,5 × 1,025^4", bul("hd", "Siyah", "39", 1).oneri, Math.round(1.5 * Math.pow(1.025, 4) * 1e4) / 1e4);
// Sünger 4 MM: 100×2 = 200 mm² ÷ 0,9 = 222,2 mm² = 0,0002 m²; 8 MM: 200×2 = 400 ÷ 1 = 0,0004 m².
bekle("sünger 4 MM / 8 MM ayrı", [bul("h4", "Siyah", "37", 1).oneri, bul("h8", "Siyah", "37", 1).oneri], [0.0002, 0.0004]);
// Astar: 10000×2 = 20000 mm² ÷ 1400 mm en = 14,2857 mm = 0,0143 m.
bekle("astar metre (top eni 140)", bul("ha", "Siyah", "37", 1).oneri, 0.0143);
bekle("kullanılmaz satır hesaba girmez", h.satirlar.some((s) => s.id === R[R.length - 1].id), false);
const enSiz = E.kalipSarfiyatHesapla(urun, kalip, stok.map((s) => (s.id === "ha" ? { ...s, topEni: undefined } : s)));
bekle("top eni yoksa öneri yok", enSiz.satirlar.filter((s) => R.find((r) => r.id === s.id).hammaddeUrunId === "ha").map((s) => [s.oneri, s.neden])[0], [null, "top eni girilmedi"]);
const eslenmemis = E.kalipSarfiyatHesapla(urun, { ...kalip, parcalar: esli.map((p) => (p.id === "c" ? { ...p, kart: "" } : p)) }, stok);
bekle("2. renge parça yoksa o satıra dokunulmaz", [bul.call(null, "hd", "1004 - Kırmızı/Bej", "37", 2) && eslenmemis.satirlar.find((s) => s.poz === 2).oneri, eslenmemis.eslenmeyen], [null, 1]);

const u = E.kalipReceteUygula(R, h);
bekle("uygula: kimlik ve sıra aynı", u.recete.map((r) => r.id), R.map((r) => r.id));
bekle("uygula: yalnız miktar değişir", Object.keys(u.recete[0]).sort(), Object.keys(R[0]).sort());
bekle("uygula: kullanılmaz satır aynen", u.recete[u.recete.length - 1], R[R.length - 1]);
bekle("uygula: değişen sayısı", u.degisen, h.satirlar.filter((s) => s.oneri !== null && s.oneri !== 1).length);
bekle("ikinci uygula: değişen yok", E.kalipReceteUygula(u.recete, E.kalipSarfiyatHesapla({ ...urun, recete: u.recete }, kalip, stok)).degisen, 0);

console.log(hata ? "  ✗ kalıp sarfiyatı birim testi BAŞARISIZ" : "  ✓ kalıp sarfiyatı birim testi");
process.exit(hata);
