// SENARYO — PROSES PLANLAMA KISMİ İŞ (v1.744.193, 274 + 056 `uretimAdimDurumlari`).
// Kullanıcı: "8 çiftin 3'ü verilmişse kalan 5 çift kuyrukta kalsın; açık iş 3 ayrı görünsün … kapasite ve bitiş tahmini
// toplam emirden değil, kalan işten … kısmi iş verilince mevcut plan satırı kaybolmasın."
// Akış (gerçek ekran): 8 çiftlik emir Proses Planlama › Kesim'de planlanır → üretim kartından GERÇEK "İşi Ver" ile 3 çift
// verilir (38:2, 39:1) → Proses Planlama'ya dönülür. Ölçülen: plan satırı duruyor, kalan 5, açık iş 3, süre kalandan
// (saatte 1 çift → 8 saat yerine 5 saat), üretim kaydında plan silinmedi. Ardından kalan 5 de verilir → satır düşer.
const { uygulamaAc, depoOku, modulAc } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

const URETIM = [{
  id: "pk1", siparisNo: "1101", takipKodu: "1101", model: "Bot", urunId: "u2", renk: "Siyah", adet: 8,
  bedenMiktarlari: [{ beden: "38", miktar: 4 }, { beden: "39", miktar: 4 }], beden: "Siyah · 38:4 39:4",
  stogaEklendiMi: false, asama: "Kesim", durum: "Devam", olusturuldu: "2026-12-01T08:00:00.000Z",
  prosesIlerleme: [
    { proses: "Kesim", sira: 1, verildiMi: false, tamamlandiMi: false, personelId: null, atamalar: [] },
    { proses: "Saya", sira: 2, verildiMi: false, tamamlandiMi: false, personelId: null, atamalar: [] },
  ],
}];

async function prosesPlanlamaAc(sayfa, proses) {
  await sayfa.getByRole("button", { name: "Planlama", exact: true }).first().click();
  await sayfa.waitForTimeout(600);
  await sayfa.locator('[data-planlama-alt="proses"]:visible').first().click();
  await sayfa.waitForTimeout(400);
  await sayfa.locator(`[data-proses-sekme="${proses}"]:visible`).first().click();
  await sayfa.waitForTimeout(500);
}

async function oku(sayfa) {
  return sayfa.evaluate(() => {
    const gor = (e) => e.getBoundingClientRect().width > 0;
    const satir = (e) => ({
      no: e.getAttribute("data-planlanan-is") || e.getAttribute("data-bekleyen-is"),
      kalan: (e.querySelector("[data-proses-kalan]") || {}).textContent || null,
      kismi: (e.querySelector("[data-proses-kismi]") || {}).textContent || null,
      acikIs: (e.querySelector("[data-proses-acik-is]") || {}).textContent || null,
      sure: (e.textContent.match(/(\d+(?:[.,]\d+)?) gün · bitiş/) || [])[1] || null,
      kesinDegil: !!e.querySelector("[data-proses-kesin-degil]"),
    });
    return {
      bekleyen: [...document.querySelectorAll("[data-bekleyen-is]")].filter(gor).map(satir),
      planlanan: [...document.querySelectorAll("[data-planlanan-is]")].filter(gor).map(satir),
    };
  });
}

async function isiVer(sayfa, miktarlar) {
  await modulAc(sayfa, "Üretim");
  await sayfa.waitForTimeout(1200);
  // Kart açık kaldıysa (ikinci verme) yeniden tıklamak onu KAPATIR — yalnız "İşi Ver" görünmüyorsa aç.
  const acikMi = () => sayfa.evaluate(() => [...document.querySelectorAll("button")].some((x) => /İşi Ver/.test(x.textContent) && x.getBoundingClientRect().width > 0));
  if (!(await acikMi())) {
    await sayfa.evaluate(() => {
      const b = [...document.querySelectorAll("*")].filter((x) => x.children.length === 0 && /^1101$/.test(x.textContent.trim()))[0];
      if (b) b.click();
    });
    await sayfa.waitForTimeout(1400);
  }
  await sayfa.evaluate((m) => {
    const set = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    [...document.querySelectorAll('input[type="number"][max]')].forEach((i) => {
      const beden = (i.parentElement.querySelector("span") || {}).textContent;
      if (beden in m) { set.call(i, String(m[beden])); i.dispatchEvent(new Event("input", { bubbles: true })); }
    });
  }, miktarlar);
  await sayfa.waitForTimeout(300);
  await sayfa.evaluate(() => {
    const s = [...document.querySelectorAll("select")].find((x) => [...x.options].some((o) => /Personel C/.test(o.textContent)));
    const o = [...s.options].find((x) => /Personel C/.test(x.textContent));
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, o.value);
    s.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await sayfa.waitForTimeout(400);
  const sonuc = await sayfa.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((x) => /İşi Ver/.test(x.textContent) && x.getBoundingClientRect().width > 0);
    if (!b) return "İşi Ver düğmesi yok";
    if (b.disabled) return "İşi Ver pasif";
    b.click(); return "tıklandı";
  });
  await sayfa.waitForTimeout(1600);
  return sonuc;
}

async function calistir() {
  const t = { ...TOHUM };
  t["uretim:siparisler"] = JSON.stringify(URETIM);
  const stok = JSON.parse(t["stok:items"]);
  const bot = stok.find((p) => p.id === "u2");
  bot.kapasite = { ...(bot.kapasite || {}), Kesim: { makineId: "mk-kesim" } };
  t["stok:items"] = JSON.stringify(stok);
  const tan = JSON.parse(t["tanimlar:data"]);
  ["Kesim", "Saya"].forEach((ad, i) => { if (!(tan.prosesler || []).some((p) => p.ad === ad)) tan.prosesler = [...(tan.prosesler || []), { id: `pr-${ad}`, ad, sira: i + 1 }]; });
  tan.kapasite = { ...(tan.kapasite || {}), makineler: [{ id: "mk-kesim", ad: "Kesim makinesi", adet: 1, gunlukSaat: 8, saatlikAdet: 1, prosesler: ["Kesim"] }] };
  t["tanimlar:data"] = JSON.stringify(tan);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2200);

  // 1) Planla (8 çift, verilmemiş).
  await prosesPlanlamaAc(sayfa, "Kesim");
  await sayfa.evaluate(() => [...document.querySelectorAll('[data-bekleyen-is="1101"] input')].forEach((i) => i.click()));
  await sayfa.locator("[data-proses-planla]:visible").first().click();
  await sayfa.waitForTimeout(1000);
  const planlandi = await oku(sayfa);

  // 2) Üretim kartından 3 çift ver (38:2, 39:1).
  const ver1 = await isiVer(sayfa, { "38": 2, "39": 1 });
  const u1 = ((await depoOku(sayfa, "uretim:siparisler")) || []).find((o) => o.id === "pk1") || {};
  const verilen = (u1.prosesIlerleme[0].atamalar || []).map((a) => a.bedenMiktarlari);
  await prosesPlanlamaAc(sayfa, "Kesim");
  const kismi = await oku(sayfa);
  const planKaydi = !!((u1.prosesPlani || {}).Kesim);

  // 3) Kalan 5'i de ver → planlanan listeden düşer, plan kaydı üretimde kalır (zararsız).
  const ver2 = await isiVer(sayfa, { "38": 2, "39": 3 });
  const u2 = ((await depoOku(sayfa, "uretim:siparisler")) || []).find((o) => o.id === "pk1") || {};
  await prosesPlanlamaAc(sayfa, "Kesim");
  const tamami = await oku(sayfa);
  await tarayici.close();
  return {
    hatalar, ver1, ver2, planlandi, verilen, kismi, planKaydiKismidenSonra: planKaydi,
    tamamiVerildi: { atamaSayisi: (u2.prosesIlerleme[0].atamalar || []).length, ekran: tamami, planKaydi: !!((u2.prosesPlani || {}).Kesim) },
  };
}

if (require.main === module) calistir().then((s) => console.log(normalles(s)));
module.exports = { calistir };
