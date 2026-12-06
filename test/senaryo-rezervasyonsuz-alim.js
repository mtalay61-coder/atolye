// SENARYO — REZERVASYONSUZ ALIM: OLUŞTURMA, TESLİM ALMA VE SONRASINDAKİ PAYLAŞIM AYRI AYRI (5 Aralık, 1.744.134).
// Kullanıcı: "Rezervasyonsuz alım siparişe tahsis oluşturmaz; ancak mal teslim alınıp serbest stoğa girince ihtiyacı karşılayabilir.
// 'İhtiyacı kapatmaz' ifadesi bu ayrımı anlatsın. Alış siparişi oluşturma, teslim alma ve sonrasındaki paylaşımı ayrı test et."
// Kurulum: Bot Siyah 42 stoğu 0 (mamulden karşılama yok). Deri Taba 0, Deri Siyah 20, Taban 42 50 (gürültü olmasın).
//   SAT-R1 (1 Ekim): Bot 42 × 2 — üretime planlı ama bağlı emir YOK-9 yok → hesap KESİN DEĞİL (Deri Taba 2).
//   SAT-R2 (2 Ekim): Bot 42 × 3 — planlanmamış (Deri Taba 3).
//   Deri Taba toplamı (MRP) kesin değil → Planlama satın alma penceresi miktarı yazmaz; elle 4 metre rezervasyonsuz alınır.
// AŞAMA 1 (oluşturma): uyarı "siparişe TAHSİS OLUŞTURMAZ" + sipariş verilince / teslim alınınca ayrımı; onaysız düğme kapalı; alış
//   kaleminde rezervasyon YOK; kartlarda Deri Taba eksiği aynen (R1 2, R2 3), yolda sayılmaz.
// AŞAMA 2 (teslim alma): alış kartından "Alış Fişi Oluştur" → Siparişten seç → Kaydet → Onay: Deri Taba stoğu 0 → 4, ALS karşılanan 4,
//   rezervasyon hâlâ yok, rezervasyon defteri değişmedi.
// AŞAMA 3 (paylaşım): serbest 4 metre tarih sırasıyla paylaşılır: R1 2 (eksik kalmaz), R2 2 (eksik 1). Aynı metre iki kez sayılmaz.
const { uygulamaAc, modulAc, depoOku } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");

async function calistir() {
  const t = { ...TOHUM };
  const stok = JSON.parse(TOHUM["stok:items"]);
  const giris = (id, renk, beden, miktar) => ({ id, tarih: "2026-09-01T09:00:00.000Z", renk, beden, miktar, kaynak: "Sayım", cariId: null, fisNo: `SAY-${id}` });
  { const b = stok.find((p) => p.id === "u2");
    b.variants = [{ renk: "Siyah", beden: "40", miktar: 0 }, { renk: "Siyah", beden: "41", miktar: 0 }, { renk: "Siyah", beden: "42", miktar: 0 }];
    b.hareketler = []; }
  { const d = stok.find((p) => p.id === "u1");
    d.variants = [{ renk: "Siyah", beden: "", miktar: 20 }, { renk: "Taba", beden: "", miktar: 0 }];
    d.hareketler = [giris("hd", "Siyah", "", 20)]; }
  stok.push({ id: "u3", ad: "Taban", kategori: "Hammadde", birim: "adet", olcuTipi: "Beden",
    variants: [{ renk: "Siyah", beden: "41", miktar: 0 }, { renk: "Siyah", beden: "42", miktar: 50 }], recete: [], hareketler: [giris("ht", "Siyah", "42", 50)] });
  t["stok:items"] = JSON.stringify(stok);
  t["uretim:siparisler"] = JSON.stringify([]);
  t["stokrez:data"] = JSON.stringify([]);
  const kalem = (id, beden, miktar, ek) => ({ id, urunId: "u2", urunAd: "Bot", renk: "Siyah", beden, miktar, karsilanan: 0, birim: "çift", birimFiyat: 10, paraBirimi: "TRY", ...(ek || {}) });
  t["siparis:data"] = JSON.stringify([
    { id: "r1", siparisNo: "SAT-R1", tip: "Satış", cariId: "c2", durum: "Bekliyor", tarih: "2026-10-01", kalemler: [kalem("r1a", "42", 2, { planlama: { tip: "Üretim", referansNo: "YOK-9" } })] },
    { id: "r2", siparisNo: "SAT-R2", tip: "Satış", cariId: "c2", durum: "Bekliyor", tarih: "2026-10-02", kalemler: [kalem("r2a", "42", 3)] },
  ]);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2200);

  const toast = () => sayfa.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").replace(/Geri al$/, "").trim()).join(" | "));
  // Sipariş kartının ihtiyaç bölümünde Deri Taba hücresinin başlığından: stok, serbest pay, yolda, eksik satırları.
  const kartDeriTaba = async (no) => {
    await modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(600);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(400);
    await sayfa.evaluate((n) => { const b = document.querySelector(`[data-siparis-tam-ekran="${n}"]`); if (b) b.click(); }, no);
    await sayfa.waitForTimeout(800);
    const acikMi = () => sayfa.evaluate(() => [...document.querySelectorAll("[data-ihtiyac-kapsam]")].some((x) => x.getBoundingClientRect().width > 0));
    if (!(await acikMi())) { await sayfa.locator('[data-kart-bolum="ihtiyac"]:visible').first().click(); await sayfa.waitForTimeout(500); }
    const r = await sayfa.evaluate(() => {
      const hucre = [...document.querySelectorAll("[data-hammadde-durum]")].filter((x) => x.getBoundingClientRect().width > 0)
        .find((x) => /Deri/.test(x.getAttribute("title") || "") && /Taba/.test(x.getAttribute("title") || ""));
      if (!hucre) return null;
      const satirlar = (hucre.getAttribute("title") || "").split("\n");
      return { durum: hucre.getAttribute("data-hammadde-durum"),
        bilgi: satirlar.filter((x) => /^(Kalan ihtiyaç|Stok|Serbest stoktan pay|Siparişte \(yolda\)|Hâlâ sipariş edilmemiş eksik|Bu siparişe ayrılmış|Rezervasyon yok)/.test(x)) };
    });
    await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(300);
    return r;
  };
  const planlamaTaba = async () => {
    await modulAc(sayfa, "Planlama"); await sayfa.waitForTimeout(700);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Hammadde İhtiyaç" && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    return sayfa.evaluate(() => [...document.querySelectorAll("button[title]")].filter((x) => x.getBoundingClientRect().width > 0)
      .map((x) => x.getAttribute("title")).filter((t) => /Varsayımsal eksik|Hâlâ sipariş edilmemiş|Gereken: 5/.test(t)).sort());
  };
  const depo = async () => {
    const deri = ((await depoOku(sayfa, "stok:items")) || []).find((p) => p.id === "u1");
    const als = ((await depoOku(sayfa, "siparis:data")) || []).filter((s) => s.tip === "Alış");
    return { deriTaba: (deri.variants.find((v) => v.renk === "Taba") || {}).miktar,
      alislar: als.map((s) => ({ no: s.siparisNo, durum: s.durum, kalemler: s.kalemler.map((k) => `${k.urunAd} ${k.renk} ${k.miktar} karşılanan ${k.karsilanan || 0} rezervasyon ${(k.rezervasyonlar || []).length}`) })),
      defter: ((await depoOku(sayfa, "stokrez:data")) || []).length };
  };

  const once = { R1: await kartDeriTaba("SAT-R1"), R2: await kartDeriTaba("SAT-R2"), planlama: await planlamaTaba(), depo: await depo() };

  // ── AŞAMA 1: OLUŞTURMA ── Planlama > Hammadde İhtiyaç'ta Deri Taba renk satırının düğmesi (kesin değil → "elle · ~N varsayım").
  await planlamaTaba();
  const satirDugmesi = await sayfa.evaluate(() => [...document.querySelectorAll("[data-satinal-satir]")].filter((x) => x.getBoundingClientRect().width > 0)
    .map((x) => ({ tur: x.getAttribute("data-satinal-satir"), metin: x.textContent.trim(), baslik: x.getAttribute("title") })).filter((x) => /Taba/.test(x.baslik)));
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-satinal-satir]")].find((x) => x.getBoundingClientRect().width > 0 && /Taba/.test(x.getAttribute("title") || "")); if (b) b.click(); });
  await sayfa.waitForTimeout(900);
  const pencere = await sayfa.evaluate(() => ({
    girdiler: [...document.querySelectorAll('input[type="number"]')].filter((x) => x.getBoundingClientRect().width > 0 && x.closest("table") && /Sipariş Edilecek/.test(x.closest("table").textContent)).map((x) => x.value),
    varsayim: [...document.querySelectorAll("[data-satinalma-varsayim]")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.textContent.trim()),
  }));
  await sayfa.locator('table:has-text("Sipariş Edilecek") input[type="number"]:visible').first().fill("4");
  await sayfa.locator('select:has(option:text("Tedarikçi seçin…")):visible').first().selectOption("c1");
  await sayfa.waitForTimeout(300);
  const dugme = () => sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Alış Siparişi Oluştur/.test(x.textContent) && x.getBoundingClientRect().width > 0); return b ? b.disabled : null; });
  const asama1 = {
    satirDugmesi, pencere,
    uyari: await sayfa.evaluate(() => [...document.querySelectorAll("[data-satinalma-rezervasyonsuz]")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.innerText.split("\n").map((s) => s.trim()).filter(Boolean))),
    satir: await sayfa.evaluate(() => [...document.querySelectorAll("[data-satinalma-rezervasyonsuz-satir]")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.textContent.trim())),
    dugmeOnaysizKapali: await dugme(),
  };
  await sayfa.locator("[data-satinalma-rezervasyonsuz-onay]:visible").first().check();
  await sayfa.waitForTimeout(200);
  asama1.dugmeOnayliKapali = await dugme();
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Alış Siparişi Oluştur/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(800);
  asama1.toast = await toast();
  asama1.depo = await depo();
  asama1.R1 = await kartDeriTaba("SAT-R1");
  asama1.R2 = await kartDeriTaba("SAT-R2");
  asama1.planlama = await planlamaTaba();

  // ── AŞAMA 2: TESLİM ALMA ── alış kartından cari alış fişi (alis-tek-ekran ile aynı yol).
  const alisNo = (asama1.depo.alislar.find((a) => /^ALS-/.test(a.no)) || {}).no;
  await modulAc(sayfa, "Alış Siparişi"); await sayfa.waitForTimeout(600);
  await sayfa.locator("[data-durum-cip=\"Tümü\"]:visible").first().click().catch(() => {});
  await sayfa.waitForTimeout(400);
  await sayfa.evaluate((n) => {
    const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === n && e.children.length === 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  }, alisNo);
  await sayfa.waitForTimeout(500);
  await sayfa.locator('button[title^="Tam ekran aç"]:visible').first().click();
  await sayfa.waitForTimeout(700);
  await sayfa.locator("[data-fis-olustur]:visible").first().click();
  await sayfa.waitForTimeout(900);
  await sayfa.locator("[data-siparisten-sec]:visible").first().click();
  await sayfa.waitForTimeout(300);
  await sayfa.locator(`[data-siparisten-ekle="${alisNo}"]:visible`).first().click();
  await sayfa.waitForTimeout(400);
  await sayfa.locator("[data-fis-kaydet]:visible").first().click();
  await sayfa.waitForTimeout(600);
  const onaySatirlari = await sayfa.evaluate(() => [...document.querySelectorAll("[data-fis-onay-satir]")].map((r) => r.textContent.replace(/\s+/g, " ").trim()));
  await sayfa.locator("[data-fis-onay-evet]").first().click();
  await sayfa.waitForTimeout(1800);
  await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(300);
  const asama2 = { alisNo, onaySatirlari, depo: await depo() };

  // ── AŞAMA 3: SONRASINDAKİ PAYLAŞIM ── serbest 4 metre tarih sırasıyla.
  const asama3 = { R1: await kartDeriTaba("SAT-R1"), R2: await kartDeriTaba("SAT-R2"), planlama: await planlamaTaba() };

  await tarayici.close();
  return { hatalar, once, asama1, asama2, asama3 };
}
if (require.main === module) calistir().then((s) => console.log(JSON.stringify(s, null, 1)));
module.exports = { calistir };
