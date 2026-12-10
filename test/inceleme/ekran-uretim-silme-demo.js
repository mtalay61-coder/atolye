// EKRAN — ÜRETİM SİLME, DEMO FİRMA YOLU (v1.744.433; kullanıcı kararı "Yalnız demo firma"). Tek seferlik tarayıcı doğrulaması.
// Aynı tohum (test/tohum.js: 1001 TESLİM ALINMIŞ — Kesim tamamlandı, stoğa eklendi, stok + cari hareketli) iki kez açılır:
//   GERÇEK — firma "nds" seçili (öbür senaryoların düzeni): panel nedeni gösterir, "Evet, Sil" YOK, 1001 kalır.
//   DEMO   — firma:secim = {kod:"demo", demo:true} (030 bulutu kapatır, AKTIF_FIRMA.demo): silme serbest, 1001 silinir.
// Demo kendi örnek verisini yalnız "demo:kuruldu" yoksa yazar (034); tohuma bu anahtar konup tohum korunur — örnek veride üretim yok.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/ekran-uretim-silme-demo.js
"use strict";
const { uygulamaAc, depoOku, modulAc, sagTikSec } = require("../ortak.js");
const { TOHUM } = require("../tohum.js");

async function kos(demo) {
  const t = { ...TOHUM, ...(demo ? { "demo:kuruldu": "2026-12-09T00:00:00Z" } : {}) };
  const bulut = [];
  const onceRota = async (s) => {
    if (demo) await s.addInitScript(() => localStorage.setItem("firma:secim", JSON.stringify({ kod: "demo", demo: true })));
    s.on("request", (r) => { if (/supabase\.co/.test(r.url())) bulut.push(`${r.method()} ${r.url().replace(/^.*\/rest\/v1\//, "")}`); });
    // Gerçek firma yolunda yazmalar olumlu yanıtlanır (sapma senaryosuyla aynı); okumalar düşer, taban tohumdan gelir.
    if (!demo) await s.route("**/rest/v1/**", (route) => (route.request().method() === "GET" ? route.abort()
      : route.fulfill({ status: 200, contentType: "application/json", body: "[]" })));
  };
  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false, onceRota, firmaSecili: !demo });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept());
  await sayfa.waitForTimeout(2500);
  // AKTIF_FIRMA paket kapsamında (global değil): firma seçimi depodan, demo hâli DEMO şeridinden okunur.
  const firma = await sayfa.evaluate(() => ({ secim: JSON.parse(localStorage.getItem("firma:secim") || "null"),
    serit: !!document.querySelector("[data-demo-seridi]") }));
  const once = ((await depoOku(sayfa, "uretim:siparisler")) || []).map((u) => u.siparisNo);
  await modulAc(sayfa, "Üretim");
  await sayfa.waitForTimeout(800);
  await sayfa.getByText("1001", { exact: true }).last().click();
  await sayfa.waitForTimeout(800);
  await sagTikSec(sayfa, "[data-uretim-kart-serit]", "sil");
  await sayfa.waitForTimeout(500);
  const panel = await sayfa.evaluate(() => {
    const e = document.querySelector("[data-uretim-sil-engel]");
    const evet = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent);
    const metin = document.body.innerText;
    return { engel: e ? e.getAttribute("data-uretim-sil-engel") : null, evetSil: evet ? evet.textContent.trim() : null,
      demoNotu: /Deneme verisi — gerçek firmada teslimi olan üretim silinemez/.test(metin) };
  });
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Evet, Sil/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await sayfa.waitForTimeout(1500);
  const sonra = ((await depoOku(sayfa, "uretim:siparisler")) || []).map((u) => u.siparisNo);
  await tarayici.close();
  return { firma, once, panel, sonra, bulutIstegi: bulut.length, hatalar };
}

(async () => {
  const sonuc = { gercek: await kos(false), demo: await kos(true) };
  console.log(JSON.stringify(sonuc, null, 1));
  const g = sonuc.gercek, d = sonuc.demo;
  const denet = [
    ["gerçek firma: seçim nds, DEMO şeridi yok", !!g.firma.secim && g.firma.secim.demo !== true && g.firma.serit === false],
    ["gerçek firma: panel engel=teslim, 'Evet, Sil' yok, demo notu yok", g.panel.engel === "teslim" && g.panel.evetSil === null && g.panel.demoNotu === false],
    ["gerçek firma: 1001 kaldı", g.once.includes("1001") && g.sonra.includes("1001")],
    ["demo: seçim {demo:true} + DEMO şeridi", !!d.firma.secim && d.firma.secim.demo === true && d.firma.serit === true],
    ["demo: engel yok, 'Evet, Sil' var, 'Deneme verisi' notu görünüyor", d.panel.engel === null && !!d.panel.evetSil && d.panel.demoNotu === true],
    ["demo: 1001 silindi", d.once.includes("1001") && !d.sonra.includes("1001")],
    ["demo: buluta hiç istek gitmedi", d.bulutIstegi === 0],
    ["iki koşuda sayfa hatası yok", g.hatalar.length === 0 && d.hatalar.length === 0],
  ];
  for (const [m, k] of denet) console.log(`${k ? "✓" : "✗"} ${m}`);
  const kaldi = denet.filter((x) => !x[1]).length;
  console.log(`SONUÇ: ${denet.length - kaldi} geçti, ${kaldi} kaldı`);
  process.exit(kaldi ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
