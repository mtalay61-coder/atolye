// SENARYO — SERBEST STOKTAN KARŞILANABİLİR + KESİN OLMAYAN SATIRDAN OTOMATİK SATIN ALMA YOK (4 Aralık, 1.744.132).
// Kullanıcı: "Serbest mamul stoğunun ihtiyacı azaltması uygun; fakat bu hesaplanan karşılama, gerçek stok ayırma değildir. Ekranda
// 'stoktan karşılandı' yerine 'serbest stoktan karşılanabilir' yaz. Aynı stok siparişler arasında yalnız bir kez paylaştırılsın …
// Hesabı kesin olmayan satırlardan otomatik satın alma/rezervasyon oluşturma. Eksik bağlantıyı ve hesapta kullanılan varsayımı göster.
// … stok pozitifken yeni hesabın doğru çalıştığını ölçen testler de bulunsun."
// Kurulum (STOK POZİTİF): Bot Siyah 41 = 9 çift (hareketten), Deri Siyah = 20 (hareketten), Deri Taba = 0, Taban 0.
//   SAT-P1 (1 Ekim): Bot 41 × 6 — planlanmamış.
//   SAT-P2 (2 Ekim): Bot 41 × 5 — planlanmamış; Bot 42 × 2 — üretime planlı ama bağlı emir YOK-9 bulunamıyor (eksik bağ).
//   Defterde SAT-P2 için Deri Taba 2 (Depo'da açık doğsun diye).
// Beklenen: P1 6 çift serbest stoktan karşılanabilir; P2'ye kalan 3 çift (aynı stok ikinci kez sayılmaz), 2 çift üretilecek;
// P2 "hesap kesin değil" — eksik bağ + varsayım ayrı satırda; Planlama'da kesin olmayan satır toplu seçime girmez; Depo'da rozet,
// Satın Al penceresi miktarı ÖN DOLU AÇMAZ ve rezervasyon payı yazmaz.
const { uygulamaAc, modulAc } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");

async function calistir() {
  const t = { ...TOHUM };
  const stok = JSON.parse(TOHUM["stok:items"]);
  const giris = (id, renk, beden, miktar) => ({ id, tarih: "2026-09-01T09:00:00.000Z", renk, beden, miktar, kaynak: "Sayım", cariId: null, fisNo: `SAY-${id}` });
  // Stok hareketlerden türetilir (012): pozitif stok GİRİŞ hareketiyle kurulur.
  { const b = stok.find((p) => p.id === "u2");
    b.variants = [{ renk: "Siyah", beden: "40", miktar: 0 }, { renk: "Siyah", beden: "41", miktar: 9 }, { renk: "Siyah", beden: "42", miktar: 0 }];
    b.hareketler = [giris("hb41", "Siyah", "41", 9)]; }
  { const d = stok.find((p) => p.id === "u1");
    d.variants = [{ renk: "Siyah", beden: "", miktar: 20 }, { renk: "Taba", beden: "", miktar: 0 }];
    d.hareketler = [giris("hd", "Siyah", "", 20)]; }
  stok.push({ id: "u3", ad: "Taban", kategori: "Hammadde", birim: "adet", olcuTipi: "Beden",
    variants: [{ renk: "Siyah", beden: "41", miktar: 0 }, { renk: "Siyah", beden: "42", miktar: 0 }], recete: [], hareketler: [] });
  t["stok:items"] = JSON.stringify(stok);
  t["uretim:siparisler"] = JSON.stringify([]);
  const kalem = (id, beden, miktar, ek) => ({ id, urunId: "u2", urunAd: "Bot", renk: "Siyah", beden, miktar, karsilanan: 0, birim: "çift", birimFiyat: 10, paraBirimi: "TRY", ...(ek || {}) });
  t["siparis:data"] = JSON.stringify([
    { id: "p1", siparisNo: "SAT-P1", tip: "Satış", cariId: "c2", durum: "Bekliyor", tarih: "2026-10-01", kalemler: [kalem("p1a", "41", 6)] },
    { id: "p2", siparisNo: "SAT-P2", tip: "Satış", cariId: "c2", durum: "Bekliyor", tarih: "2026-10-02", kalemler: [kalem("p2a", "41", 5),
      kalem("p2b", "42", 2, { planlama: { tip: "Üretim", referansNo: "YOK-9" } })] },
  ]);
  t["stokrez:data"] = JSON.stringify([{ id: "rz1", siparisId: "p2", siparisNo: "SAT-P2", urunId: "u1", renk: "Taba", beden: "", miktar: 2, tuketilen: 0, tarih: "2026-10-02" }]);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2200);

  const kartOku = async (no) => {
    await modulAc(sayfa, "Sipariş"); await sayfa.waitForTimeout(600);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Tümü\s*\(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(400);
    await sayfa.evaluate((n) => { const b = document.querySelector(`[data-siparis-tam-ekran="${n}"]`); if (b) b.click(); }, no);
    await sayfa.waitForTimeout(800);
    // Bölüm açık/kapalı durumu hatırlanıyor: yalnız kapalıysa tıkla (açıkken tıklamak kapatır).
    const acikMi = () => sayfa.evaluate(() => [...document.querySelectorAll("[data-ihtiyac-kapsam]")].some((x) => x.getBoundingClientRect().width > 0));
    if (!(await acikMi())) { await sayfa.locator('[data-kart-bolum="ihtiyac"]:visible').first().click(); await sayfa.waitForTimeout(500); }
    const r = await sayfa.evaluate(() => {
      const gor = (sec) => [...document.querySelectorAll(sec)].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.textContent.replace(/\s+/g, " ").trim());
      return { serbest: gor("[data-ihtiyac-urun-stogundan]"), koli: gor("[data-ihtiyac-koliye-ayrildi]"), nedenler: gor("[data-ihtiyac-neden]"),
        kesinDegilBaslik: gor("[data-ihtiyac-kesin-degil] b"), eskiMetin: /Ürün stoğundan karşılanan/.test(document.body.innerText) };
    });
    await sayfa.keyboard.press("Escape"); await sayfa.waitForTimeout(300);
    return r;
  };
  const p1 = await kartOku("SAT-P1");
  const p2 = await kartOku("SAT-P2");

  // PLANLAMA > Hammadde İhtiyaç: kesin değil nedenleri ve toplu seçim kutusu (kesin olmayan hammaddede yok).
  await modulAc(sayfa, "Planlama"); await sayfa.waitForTimeout(700);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Hammadde İhtiyaç" && x.getBoundingClientRect().width > 0); if (b) b.click(); });
  await sayfa.waitForTimeout(700);
  const planlama = await sayfa.evaluate(() => {
    const gor = (x) => x.getBoundingClientRect().width > 0;
    const kartlar = [...document.querySelectorAll("[data-hm-kart-durum]")].filter(gor);
    return {
      nedenler: [...document.querySelectorAll("[data-ihtiyac-neden]")].filter(gor).map((x) => x.textContent.replace(/\s+/g, " ").trim()).sort(),
      // Kesin olmayan hammaddelerde "tümünü seç" / satır seçim kutusu çıkmaz.
      secimKutusu: kartlar.map((k) => `${(k.querySelector("span[style*='font-weight: 700']") || {}).textContent}: ${k.querySelectorAll('input[type="checkbox"]').length}`).sort(),
    };
  });

  // DEPO (Rezervasyon Deposu): kesin olmayan satırda rozet; Satın Al penceresi miktarı ön dolu açmaz, rezervasyon payı yazmaz.
  await modulAc(sayfa, "Depo"); await sayfa.waitForTimeout(900);
  const depo = await sayfa.evaluate(() => {
    const tr = [...document.querySelectorAll("tr")].find((x) => /Deri/.test(x.textContent) && x.getBoundingClientRect().width > 0);
    const rozet = tr ? tr.querySelector("[data-depo-kesin-degil]") : null;
    return { rozet: rozet ? rozet.textContent.trim() : null, rozetBasligi: rozet ? rozet.getAttribute("title") : null,
      satinAlVar: !!tr && /Satın Al/.test(tr.textContent) };
  });
  let pencere = null;
  if (depo.satinAlVar) {
    await sayfa.evaluate(() => {
      const tr = [...document.querySelectorAll("tr")].find((x) => /Deri/.test(x.textContent) && x.getBoundingClientRect().width > 0);
      const b = tr && [...tr.querySelectorAll("button")].find((x) => /Satın Al/.test(x.textContent));
      if (b) b.click();
    });
    await sayfa.waitForTimeout(1400);
    pencere = await sayfa.evaluate(() => {
      const gor = (x) => x.getBoundingClientRect().width > 0;
      const girdiler = [...document.querySelectorAll('input[type="number"]')].filter(gor).filter((x) => x.closest("table") && /Sipariş Edilecek/.test(x.closest("table").textContent));
      return {
        girdiDegerleri: girdiler.map((x) => x.value),
        kesinDegilNotu: [...document.querySelectorAll("[data-satinalma-kesin-degil]")].filter(gor).map((x) => x.innerText.replace(/\s+/g, " ").trim()),
        // Varsayımsal miktar kesin öneri gibi gösterilmez ("~N varsayım", soluk).
        varsayimHucresi: [...document.querySelectorAll("[data-satinalma-varsayim]")].filter(gor).map((x) => `${x.textContent.trim()} | ${x.getAttribute("title")}`),
      };
    });
    // ELLE REZERVASYONSUZ ALIM (kullanıcı, 4 Aralık): "bunun sipariş ihtiyacını kapatmadığı kullanıcıya açıkça gösterilsin".
    const btnDurum = () => sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Alış Siparişi Oluştur/.test(x.textContent) && x.getBoundingClientRect().width > 0);
      return b ? { kapali: b.disabled, baslik: b.getAttribute("title") } : null; });
    await sayfa.locator('table:has-text("Sipariş Edilecek") input[type="number"]:visible').first().fill("4");
    await sayfa.locator('select:has(option:text("Tedarikçi seçin…")):visible').first().selectOption("c1");
    await sayfa.waitForTimeout(300);
    const elle = await sayfa.evaluate(() => {
      const gor = (x) => x.getBoundingClientRect().width > 0;
      return { uyari: [...document.querySelectorAll("[data-satinalma-rezervasyonsuz]")].filter(gor).map((x) => x.innerText.replace(/\s+/g, " ").trim()),
        satir: [...document.querySelectorAll("[data-satinalma-rezervasyonsuz-satir]")].filter(gor).map((x) => x.textContent.trim()),
        rezerveOzeti: /rezerve edilecek/.test(document.body.innerText) };
    });
    elle.dugmeOnaysiz = await btnDurum();
    await sayfa.locator("[data-satinalma-rezervasyonsuz-onay]:visible").first().check();
    await sayfa.waitForTimeout(200);
    elle.dugmeOnayli = await btnDurum();
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /Alış Siparişi Oluştur/.test(x.textContent) && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    elle.toast = await sayfa.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").replace(/Geri al$/, "").trim()).join(" | "));
    pencere.elle = elle;
  }
  // Alış oluştuktan sonra: SAT-P2'nin ihtiyacı AÇIK kalır (rezervasyonsuz alış o siparişin net ihtiyacını düşürmez).
  const p2Sonra = pencere && pencere.elle ? await kartOku("SAT-P2") : null;
  // Planlama matrisinde Deri Taba: rezervasyonsuz alış siparişin "yolda"sına sayılmaz, varsayımsal eksik ~2 aynen kalır (ihtiyacı kapatmaz).
  let planlamaSonra = null;
  if (pencere && pencere.elle) {
    await modulAc(sayfa, "Planlama"); await sayfa.waitForTimeout(700);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Hammadde İhtiyaç" && x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
    planlamaSonra = await sayfa.evaluate(() => [...document.querySelectorAll("button[title]")].filter((x) => x.getBoundingClientRect().width > 0)
      .map((x) => x.getAttribute("title")).filter((t) => /Varsayımsal eksik|Hâlâ sipariş edilmemiş/.test(t)).sort());
  }
  await tarayici.close();
  return { hatalar, p1, p2, planlama, depo, pencere, p2Sonra, planlamaSonra };
}
if (require.main === module) calistir().then((s) => console.log(JSON.stringify(s, null, 1)));
module.exports = { calistir };
