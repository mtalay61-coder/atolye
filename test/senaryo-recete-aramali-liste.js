// SENARYO — REÇETEDE ARAMALI LİSTELER (9 Aralık, v1.744.342).
//
// Kullanıcı (Yeni Reçete Satırı Ekle ekran görüntüsü, her mamul renginin yanında "ara…" kutusu + açılır liste): "reçetede buralarda
// aramadan filtreli olsun" — seçim: arama listenin İÇİNDE (reçete kartlarındaki turuncu kutu gibi), ayrı "ara…" kutusu kalksın. Sonra
// (Reçete şablonu / Başka stoktan reçete çek ekranı): "buradada liste aynı şekilde olsun" — seçim: bu iki liste.
//
// Aynı senaryo hem eski (317: <select> + yanında "ara…") hem yeni (342: aramalı liste) arayüzü sürer; hangisi varsa onu kullanır:
//   A. Çizme (Kahve Süet / Lacivert Süet / Siyah) › Yeni Reçete Satırı Ekle › Deri (10 renk): renk kutularının türü ve "ara…" kutusu
//      sayısı; "Hepsi → Bej" + Uygula; Kahve Süet satırında "k" yazınca kalan seçenekler, sonra Kahve; Lacivert Süet → Lacivert ("la");
//      Reçeteye Ekle (1,5).
//   B. Terlik › Reçete şablonu: iki şablondan "yaz" yazınca kalan, "Yazlık astar" uygula.
//   C. Sandalet › Başka stoktan reçete çek: iki kaynaktan "bo" yazınca kalan, "Bot" çek.
// Ölçülen: arayüz türü, süzülen seçenekler ve — asıl — her üründe reçeteye YAZILAN satırlar (hammadde, proses, mamul renk / beden,
// renk, beden, miktar). Önce ve sonra yazılanlar aynı olmalı; değişen yalnız seçme biçimi.
const { uygulamaAc, depoOku, modulAc } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");
const { normalles } = require("./senaryo-fis.js");

const DERI_RENK = ["Siyah", "Taba", "Kahve", "Lacivert", "Bej", "Beyaz", "Kırmızı", "Gri", "Krem", "Bordo"];

async function calistir() {
  const t = { ...TOHUM };
  const stok = JSON.parse(TOHUM["stok:items"]);
  const deri = stok.find((p) => p.id === "u1");
  deri.variants = DERI_RENK.map((r) => ({ renk: r, beden: "Standart", miktar: 10, minStok: 0 }));
  const mamul = (id, ad, renkler) => ({ id, ad, kategori: "Mamul", birim: "çift", olcuTipi: "Beden", recete: [], hareketler: [],
    variants: renkler.flatMap((r) => ["40", "41"].map((b) => ({ renk: r, beden: b, miktar: 0, minStok: 0 }))) });
  stok.push({ id: "a9", ad: "Astar Dana", kategori: "Hammadde", birim: "desi", hareketler: [],
    variants: ["Bej", "Taba"].map((r) => ({ renk: r, beden: "Standart", miktar: 10, minStok: 0 })) });
  stok.push(mamul("cz", "Çizme", ["Kahve Süet", "Lacivert Süet", "Siyah"]));
  stok.push(mamul("tr", "Terlik", ["Siyah"]));
  stok.push(mamul("sn", "Sandalet", ["Siyah", "Taba"]));
  const kaynak2 = mamul("bb", "Babet", ["Siyah"]);
  kaynak2.recete = [{ id: "rb1", hammaddeUrunId: "a9", hammaddeAd: "Astar Dana", renk: "Bej", beden: "Standart", mamulRenk: "Siyah", mamulBeden: "Tüm Bedenler",
    miktar: 1, birim: "desi", proses: "Kesim", eklemeTarihi: "2026-09-20T08:00:00.000Z" }];
  stok.push(kaynak2);
  t["stok:items"] = JSON.stringify(stok);
  const tan = JSON.parse(TOHUM["tanimlar:data"]);
  tan.receteSablonlari = [
    { id: "rs1", ad: "Standart bot", satirlar: [{ id: "s1", hammaddeUrunId: "u1", hammaddeAd: "Deri", renk: "Siyah", beden: "Standart", miktar: 0.5, birim: "desi", proses: "Kesim" }] },
    { id: "rs2", ad: "Yazlık astar", satirlar: [{ id: "s2", hammaddeUrunId: "a9", hammaddeAd: "Astar Dana", renk: "Bej", beden: "Standart", miktar: 0.8, birim: "desi", proses: "Kesim" }] },
  ];
  t["tanimlar:data"] = JSON.stringify(tan);

  const { tarayici, sayfa } = await uygulamaAc(t, { hataYaz: false });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2300);
  await modulAc(sayfa, "Ürün Stok");
  await sayfa.waitForTimeout(600);

  const urunAc = async (ad) => {
    await modulAc(sayfa, "Ürün Stok");
    await sayfa.waitForTimeout(700);
    await sayfa.evaluate((ad) => {
      const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === ad && e.children.length === 0);
      let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
    }, ad);
    await sayfa.waitForTimeout(900);
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Reçete/.test(x.textContent.trim()) && x.offsetParent); if (b) b.click(); });
    await sayfa.waitForTimeout(700);
  };
  // Bir listeyi hangi arayüz varsa onunla seç: <select> (317) → yanındaki "ara…" kutusuna yaz (varsa), seçenekleri oku, değeri ver;
  // aramalı liste (342) → kutuya dokun, listenin içindeki kutuya yaz, seçenekleri oku, seçeneğe dokun. Döner: { tur, kalan }.
  // EKRAN_DIZIN verilirse (yalnız inceleme için; altın çıktıyı değiştirmez) her seçimde yazı girilmiş liste açıkken ekran alınır.
  const ekran = async (ad) => { if (process.env.EKRAN_DIZIN) await sayfa.screenshot({ path: `${process.env.EKRAN_DIZIN}/${ad}.png` }); };
  const sec = async (bul, yazi, deger, ad) => {
    const h = await sayfa.evaluateHandle(bul);
    const tur = await h.evaluate((e) => (e ? e.tagName.toLowerCase() : "yok"));
    if (tur === "select") {
      const araKutusu = await h.evaluate((s, yazi) => {
        const ara = s.parentElement && s.parentElement.querySelector("[data-suzulen-ara]");
        if (ara && yazi != null) {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(ara, yazi);
          ara.dispatchEvent(new Event("input", { bubbles: true }));
        }
        return !!ara;
      }, yazi);
      await sayfa.waitForTimeout(200);
      if (ad) await ekran(ad);
      const secenekler = await h.evaluate((s) => [...s.options].filter((o) => o.value).map((o) => o.text));
      await h.evaluate((s, v) => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, v); s.dispatchEvent(new Event("change", { bubbles: true })); }, deger);
      await sayfa.waitForTimeout(200);
      return { tur: "select", kalan: secenekler, araKutusu };
    }
    if (tur === "button") {
      await h.click();
      await sayfa.waitForTimeout(200);
      if (yazi != null) { await sayfa.locator("[data-aramali-liste-ara]").fill(yazi); await sayfa.waitForTimeout(200); }
      const secenekler = await sayfa.evaluate(() => [...document.querySelectorAll("[data-aramali-liste] [data-aramali-liste-secenek]")].filter((b) => b.getAttribute("data-aramali-liste-secenek")).map((b) => b.textContent.replace(/^✓ /, "").trim()));
      if (ad) await ekran(ad);
      await sayfa.locator(`[data-aramali-liste] [data-aramali-liste-secenek="${deger}"]`).first().click();
      await sayfa.waitForTimeout(200);
      return { tur: "aramalı liste", kalan: secenekler, araKutusu: false };
    }
    return { tur, kalan: [] };
  };
  const yazilan = async (id) => ((((await depoOku(sayfa, "stok:items")) || []).find((p) => p.id === id) || {}).recete || [])
    .map((r) => `${r.hammaddeAd} · ${r.proses || "-"} · ${r.mamulRenk}/${r.mamulBeden} → ${r.renk}/${r.beden} · ${r.miktar}`).sort();

  // A — Yeni Reçete Satırı Ekle
  await urunAc("Çizme");
  const kutu = sayfa.locator('input[placeholder="Hammadde ara…"]:visible').first();
  await kutu.click(); await kutu.fill("Der"); await sayfa.waitForTimeout(300);
  await sayfa.locator("button:visible", { hasText: "Deri" }).first().dispatchEvent("mousedown");
  await sayfa.waitForTimeout(500);
  const a = {};
  a.arayuz = await sayfa.evaluate(() => {
    const g = (x) => x && x.getBoundingClientRect().width > 0;
    return { renkKutusu: [...document.querySelectorAll("[data-recete-renk-eslesme]")].filter(g).map((e) => e.tagName.toLowerCase()).join(","),
      araKutusu: [...document.querySelectorAll("[data-suzulen-ara]")].filter(g).length };
  });
  const eslesme = () => sayfa.evaluate(() => [...document.querySelectorAll("[data-recete-renk-eslesme]")].map((e) => `${e.getAttribute("data-recete-renk-eslesme")} = ${e.value || "(boş)"}`));
  a.ilk = await eslesme();
  const hepsiBul = () => { const sp = [...document.querySelectorAll("span")].find((x) => x.textContent.trim() === "Hepsi →" && x.getBoundingClientRect().width > 0);
    const n = sp && sp.nextElementSibling; return n && n.tagName === "SPAN" ? n.querySelector("select") : n; };
  a.hepsi = await sec(hepsiBul, "be", "Bej");
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.getBoundingClientRect().width > 0 && x.textContent.trim() === "Uygula"); if (b) b.click(); });
  await sayfa.waitForTimeout(300);
  a.hepsidenSonra = await eslesme();
  a.kahve = await sec(() => document.querySelector('[data-recete-renk-eslesme="Kahve Süet|1"]'), "k", "Kahve", "1-renk-eslestirme");
  a.lacivert = await sec(() => document.querySelector('[data-recete-renk-eslesme="Lacivert Süet|1"]'), "la", "Lacivert");
  a.son = await eslesme();
  await sayfa.evaluate(() => {
    const l = [...document.querySelectorAll("label")].find((x) => /^Miktar \(/.test(x.textContent.trim()) && x.getBoundingClientRect().width > 0);
    const i = l && l.querySelector("input");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, "1.5"); i.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await sayfa.waitForTimeout(150);
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.getBoundingClientRect().width > 0 && x.textContent.trim() === "Reçeteye Ekle"); if (b) b.click(); });
  await sayfa.waitForTimeout(900);
  a.yazilan = await yazilan("cz");

  // B — Reçete şablonu
  await urunAc("Terlik");
  await sayfa.locator("[data-recete-araclar-ac]:visible").first().click();
  await sayfa.waitForTimeout(300);
  const b = await sec(() => [...document.querySelectorAll("[data-recete-sablon-sec]")].find((e) => e.getBoundingClientRect().width > 0), "yaz", "rs2", "2-recete-sablonu");
  await sayfa.locator("[data-recete-sablon-uygula]:visible").first().click();
  await sayfa.waitForTimeout(900);
  b.yazilan = await yazilan("tr");

  // C — Başka stoktan reçete çek
  await urunAc("Sandalet");
  await sayfa.locator("[data-recete-araclar-ac]:visible").first().click();
  await sayfa.waitForTimeout(300);
  const c = await sec(() => [...document.querySelectorAll("[data-recete-kopya-kaynak]")].find((e) => e.getBoundingClientRect().width > 0), "bo", "u2", "3-baska-stoktan");
  await sayfa.locator("[data-recete-kopya-uygula]:visible").first().click();
  await sayfa.waitForTimeout(1000);
  c.yazilan = await yazilan("sn");

  await tarayici.close();
  return { hatalar, a, b, c };
}

if (require.main === module) {
  calistir().then((s) => {
    if (s.hatalar.length) console.log("SAYFA HATASI:", s.hatalar.join(" | "));
    console.log(normalles(s));
  });
}

module.exports = { calistir };
