// SENARYO — KALIP SARFİYATI (v1.744.487, 158). Kullanıcı: "Daha tutarlı sarfiyat lazım … parçalar ile stokları eşleştireceğiz,
// beden sarfiyatları renkler dahil." Mamul kartı › "Kalıp / Sarfiyat": Deri Studio proje dosyası yüklenir, parçalar reçete
// kartlarına otomatik eşlenir, beden beden öneri çıkar, "Reçeteye uygula" yalnız miktarı yazar (kimlik / renk / sıra aynen).
// Ölçülen: otomatik eşleme, sonuç matrisi (40 / 41 / 42), astarda top eni girilince öneri, uygulamadan sonra kayıttaki miktarlar.
const fs = require("fs");
const path = require("path");
const os = require("os");
const { uygulamaAc, modulAc, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

const dik = (w, h) => [{ x: 0, y: 0, b: 0 }, { x: w, y: 0, b: 0 }, { x: w, y: h, b: 0 }, { x: 0, y: h, b: 0 }];
const PROJE = {
  schema: 4, source: "Senaryo.dxf", settings: { mm: 1, baseSize: 41, growth: 2.5 }, warnings: ["Açık kontur: 99", "Açık kontur: 99"],
  parts: [
    { id: "p0", name: "D1 · 1", block: "D1", material: "DERİ", enabled: true, qty: 1, vertices: dik(100, 50) },
    { id: "p1", name: "D1 · 2", block: "D1", material: "DERİ", enabled: false, qty: 1, vertices: dik(10, 10) },
    { id: "p2", name: "A1 · 3", block: "A1", material: "ASTAR", enabled: true, qty: 1, vertices: dik(100, 70) },
  ],
};

function tohum() {
  const t = { ...TOHUM };
  const stok = JSON.parse(t["stok:items"]);
  stok.push(
    { id: "hk1", ad: "DERİ NAPA", kategori: "Hammadde", birim: "Desi", olcuTipi: "Serbest", variants: [{ renk: "Siyah", beden: "", miktar: 100 }], hareketler: [], recete: [] },
    { id: "hk2", ad: "ASTAR KUMAŞ", kategori: "Hammadde", birim: "metre", olcuTipi: "Serbest", kesimVerimi: 100, variants: [{ renk: "Bej", beden: "", miktar: 50 }], hareketler: [], recete: [] },
  );
  const recete = [];
  ["40", "41", "42"].forEach((b) => {
    recete.push({ id: `kd${b}`, proses: "Kesim", hammaddeUrunId: "hk1", hammaddeAd: "DERİ NAPA", renk: "Siyah", beden: "", mamulRenk: "Siyah", mamulBeden: b, miktar: 3, birim: "Desi", eklemeId: "ek1" });
    recete.push({ id: `ka${b}`, proses: "Kesim", hammaddeUrunId: "hk2", hammaddeAd: "ASTAR KUMAŞ", renk: "Bej", beden: "", mamulRenk: "Siyah", mamulBeden: b, miktar: 0.5, birim: "metre", eklemeId: "ek2" });
  });
  stok.push({ id: "mk1", ad: "Kalıplı Model", kategori: "Mamul", birim: "çift", olcuTipi: "Beden",
    variants: ["40", "41", "42"].map((b) => ({ renk: "Siyah", beden: b, miktar: 0 })), hareketler: [], recete });
  t["stok:items"] = JSON.stringify(stok);
  return t;
}

async function calistir() {
  const { tarayici, sayfa } = await uygulamaAc(tohum(), { hataYaz: false });
  await sayfa.setViewportSize({ width: 1500, height: 1000 });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept());
  await sayfa.waitForTimeout(2200);
  await modulAc(sayfa, "Ürün Stok");
  await sayfa.waitForTimeout(700);
  await sayfa.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === "Kalıplı Model" && e.children.length === 0);
    let p = el;
    for (let i = 0; i < 6 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  });
  await sayfa.waitForTimeout(900);
  await sayfa.locator('button:has-text("Kalıp / Sarfiyat"):visible').first().click();
  await sayfa.waitForTimeout(500);
  const bosMetin = await sayfa.locator("[data-kalip-sarfiyat]").innerText();

  const dosya = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "kalip-")), "proje.json");
  fs.writeFileSync(dosya, JSON.stringify(PROJE));
  await sayfa.setInputFiles("[data-kalip-dosya]", dosya);
  await sayfa.waitForTimeout(600);

  const tablo = (secici) => sayfa.evaluate((s) => [...document.querySelectorAll(`${s} tr`)].map((tr) =>
    [...tr.querySelectorAll("th,td")].map((td) => { const sel = td.querySelector("select"); return sel ? sel.options[sel.selectedIndex].text : (td.querySelector("input") ? td.querySelector("input").value : td.innerText.trim()); })), secici);
  const parcalar = await tablo("[data-kalip-parcalar]");
  const sonucOnce = await tablo("[data-kalip-sonuc]");
  // Astarın top eni girilir (hammadde kartına yazılır) → astar satırları öneri alır.
  await sayfa.fill('[data-kalip-en-giris="hk2"]', "140");
  await sayfa.locator('[data-kalip-en-giris="hk2"]').blur();
  await sayfa.waitForTimeout(600);
  const sonucEn = await tablo("[data-kalip-sonuc]");
  const uygulaMetin = await sayfa.locator("[data-kalip-uygula]").innerText();
  await sayfa.locator("[data-kalip-uygula]").click();
  await sayfa.waitForTimeout(900);
  const stok = await depoOku(sayfa, "stok:items");
  const model = stok.find((u) => u.id === "mk1");
  const astar = stok.find((u) => u.id === "hk2");
  const kayit = {
    recete: model.recete.map((r) => [r.id, r.mamulBeden, r.renk, r.miktar]),
    kalip: model.kalipSarfiyat && { kaynak: model.kalipSarfiyat.kaynak, anaBeden: model.kalipSarfiyat.anaBeden, parcalar: model.kalipSarfiyat.parcalar.map((p) => [p.id, p.alan, p.adet, p.poz]) },
    astarTopEni: astar.topEni,
  };
  const uygulaSonra = await sayfa.locator("[data-kalip-uygula]").innerText();
  await tarayici.close();
  return { hatalar, bosMetinVar: /henüz kalıp yüklenmedi/.test(bosMetin), parcalar, sonucOnce, sonucEn, uygulaMetin, uygulaSonra, kayit };
}

if (require.main === module) {
  calistir().then((s) => {
    if (s.hatalar.length) console.log("SAYFA HATASI:", s.hatalar.join(" | "));
    console.log(normalles(s));
  });
}
module.exports = { calistir };
