// SENARYO — REÇETE PROSES NUMARASI = REÇETEDEKİ YERİ (v1.744.304)
// Kullanıcı (8 Aralık, 27162 D): "Proses bir olsun. Bir sonraki 2, 3, 4 diye gitsin … numaralar atlayarak gitmiş."
// Tanımlar: Kesim 0, Saya 1, Zımba 2, Boya 3, Kalfa 4. "Bot" reçetesinde Kesim, Saya, Kalfa var → eski gösterim 1, 2, 5.
// Ölçülen: kartta proses adları ve numara kutuları; Kalfa'ya "1" yazınca sıra, numaralar ve kayıtlı ürüne özel sıra.
const { uygulamaAc, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

async function calistir() {
  const hatalar = [];
  const t = { ...TOHUM };
  const tan = JSON.parse(TOHUM["tanimlar:data"]);
  tan.prosesler = ["Kesim", "Saya", "Zımba", "Boya", "Kalfa"].map((ad, sira) => ({ id: "p" + (sira + 1), ad, sira }));
  t["tanimlar:data"] = JSON.stringify(tan);
  const st = JSON.parse(TOHUM["stok:items"]);
  const bot = st.find((p) => p.id === "u2");
  bot.recete = [["e1", "Kesim"], ["e2", "Saya"], ["e3", "Kalfa"]].map(([eid, proses]) => ({ id: "r-" + eid, eklemeId: eid, proses,
    hammaddeUrunId: "u1", hammaddeAd: "Deri", renk: "Siyah", beden: "", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler", miktar: 1, birim: "metre" }));
  t["stok:items"] = JSON.stringify(st);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2500);
  await sayfa.evaluate(() => { const b = document.querySelector('[data-nav="Ürün Stok"]'); if (b) b.click(); });
  await sayfa.waitForTimeout(800);
  await sayfa.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === "Bot" && e.getBoundingClientRect().width > 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  });
  await sayfa.waitForTimeout(1100);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
  await sayfa.waitForTimeout(800);
  // Numara kutusu: eski ve yeni kodda başlığı "Bu prosesin" ile başlar; yanındaki metin proses adıdır.
  const oku = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="number"]')]
    .filter((i) => (i.title || "").startsWith("Bu prosesin") && i.offsetParent)
    .map((i) => `${i.value}.${(i.parentElement.textContent || "").replace(/[.★\s]/g, "")}`));
  const once = await oku();
  // Kalfa'yı 1. sıraya al
  await sayfa.evaluate(() => {
    const i = [...document.querySelectorAll('input[type="number"]')].find((x) => (x.title || "").startsWith("Bu prosesin") && /Kalfa/.test(x.parentElement.textContent));
    i.focus();
  });
  await sayfa.keyboard.press("Control+A");
  await sayfa.keyboard.type("1");
  await sayfa.keyboard.press("Tab");
  await sayfa.waitForTimeout(900);
  const sonra = await oku();
  const kayit = (await depoOku(sayfa, "stok:items")).find((p) => p.id === "u2");
  await tarayici.close();
  return { hatalar, ilkGorunum: once, kalfaBireSonra: sonra, ozelSira: kayit.receteProsesSirasiOverride || null };
}

if (require.main === module) {
  calistir().then((s) => console.log(normalles(s)));
}

module.exports = { calistir };
