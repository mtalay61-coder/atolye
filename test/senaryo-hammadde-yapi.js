// SENARYO — HAMMADDE RENK / ÖLÇÜ KULLANIMI (4 Aralık, v1.744.116; tasarım 155, sunucu paketi 156).
// Kullanıcı: "Hammadde baştan belirlensin, renk beden kullanımını onaylıyorum" · kilit: "kullanılmadıysa düzeltilebilir".
// Ölçülenler:
//   1. Renk kullanımı seçilmeden matris kurulmaz (ileti); Renkli seçilip renk seçilmezse de kurulmaz.
//   2. Renksiz + "beden/ölçü yok" ile açılan kart alanları taşır (sunucu paketi kurulu: hy_surum = 2).
//   3. Kartta "Renk / ölçü kullanımı: Renksiz · Ölçüsüz"; Renk Ekle, Beden Ekle, Boyut Ekle düğmeleri yok.
//   4. Düzelt → sunucu KR121 ile reddederse ileti olduğu gibi gösterilir, kart değişmez; kabul ederse kart sunucunun değerini alır.
//   5. Paket kurulu değilse (hy_surum yok) kart alanlar OLMADAN açılır ve kullanıcıya söylenir.
const { uygulamaAc, depoOku, modulAc, hammaddeYapiSec } = require("./ortak.js");
const { TOHUM } = require("./tohum.js");

const toastOku = (sayfa) => sayfa.evaluate(() => { const t = document.querySelector("[data-toast]"); return t ? t.textContent.trim() : null; });
const tikla = (sayfa, desen) => sayfa.evaluate((d) => { const b = [...document.querySelectorAll("button")].find((x) => new RegExp(d).test(x.textContent.trim()) && x.getBoundingClientRect().width > 0 && !x.disabled); if (b) b.click(); return !!b; }, desen);
async function adYaz(sayfa, ad) {
  await sayfa.evaluate((ad) => {
    const l = [...document.querySelectorAll("label")].find((x) => /^Ürün Adı/.test(x.textContent.trim()));
    const i = l && l.querySelector("input");
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(i, ad); i.dispatchEvent(new Event("input", { bubbles: true }));
  }, ad);
  await sayfa.waitForTimeout(250);
}
async function formAc(sayfa) {
  await modulAc(sayfa, "Stok");
  await sayfa.waitForTimeout(500);
  await tikla(sayfa, "Ürün Ekle");
  await sayfa.waitForTimeout(600);
}

async function calistir(paketKurulu) {
  // Sunucu taklidi: hy_surum (paket var / yok), hy_kart_kullanim_degistir (ilk çağrı KR121, ikinci kabul).
  let rpcSayisi = 0; const rpcGovdeleri = [];
  const onceRota = async (sayfa) => {
    if (paketKurulu) await sayfa.route("**/rest/v1/rpc/hy_surum**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "2" }));
    await sayfa.route("**/rest/v1/rpc/hy_kart_kullanim_degistir**", (r) => {
      rpcSayisi++; const g = JSON.parse(r.request().postData() || "{}"); rpcGovdeleri.push(g);
      if (rpcSayisi === 1) return r.fulfill({ status: 400, contentType: "application/json",
        body: JSON.stringify({ code: "KR121", details: null, hint: null, message: `KR121: "${"Sünger Test"}" hammaddesi kullanılmış (stok hareketi var) — renk / ölçü kullanımı artık değiştirilemez. Hiçbir şey kaydedilmedi.` }) });
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: g.p_urun, renk_kullanimi: g.p_yeni_renk, olcu_kullanimi: g.p_yeni_olcu }) });
    });
  };
  const { tarayici, sayfa } = await uygulamaAc({ ...TOHUM }, { hataYaz: false, onceRota });
  const hatalar = [];
  sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  await sayfa.waitForTimeout(2300);
  const sonuc = {};

  await formAc(sayfa);
  await adYaz(sayfa, "Sünger Test");
  // 1a. Seçim yok.
  await tikla(sayfa, "Matris Oluştur");
  await sayfa.waitForTimeout(300);
  sonuc.secimsiz = { ileti: await toastOku(sayfa), matris: await sayfa.evaluate(() => !!document.querySelector("[data-stok-matrisi]")) };
  // 1b. Renkli ama renk yok.
  await hammaddeYapiSec(sayfa, "renkli", true);
  await tikla(sayfa, "Matris Oluştur");
  await sayfa.waitForTimeout(300);
  sonuc.renkliRenksiz = { ileti: await toastOku(sayfa), matris: await sayfa.evaluate(() => !!document.querySelector("[data-stok-matrisi]")) };
  // 2. Renksiz + ölçüsüz.
  await hammaddeYapiSec(sayfa, "renksiz", true);
  sonuc.renkSeciciGizli = await sayfa.evaluate(() => !document.querySelector("[data-hammadde-renk-arama]") && !!document.querySelector("[data-renksiz-not]"));
  await tikla(sayfa, "Matris Oluştur");
  await sayfa.waitForTimeout(400);
  // Kaydetme sırasında görünen TÜM iletiler (ardışık iletiler birbirinin üstüne yazar; sondakini okumak yetmez).
  await sayfa.evaluate(() => { window.__iletiler = []; new MutationObserver(() => { const t = document.querySelector("[data-toast]"); const m = t && t.textContent.trim(); if (m && window.__iletiler[window.__iletiler.length - 1] !== m) window.__iletiler.push(m); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
  await sayfa.evaluate(() => { const b = [...document.querySelectorAll("button.btn-save")].find((x) => x.getBoundingClientRect().width > 0 && !x.disabled); if (b) b.click(); });
  await sayfa.waitForTimeout(1500);
  const u = ((await depoOku(sayfa, "stok:items")) || []).find((p) => p.ad === "Sünger Test");
  sonuc.kayit = u ? { renkKullanimi: u.renkKullanimi || null, olcuKullanimi: u.olcuKullanimi || null, varyant: (u.variants || []).map((v) => `${v.renk}/${v.beden}/${v.renkId || "-"}`) } : "kaydedilmedi";
  sonuc.kayitIletileri = await sayfa.evaluate(() => window.__iletiler);

  // 3. Kart.
  await sayfa.evaluate(() => {
    const el = [...document.querySelectorAll("*")].find((e) => e.getBoundingClientRect().width > 0 && (e.textContent || "").trim() === "Sünger Test" && e.children.length === 0);
    let p = el; for (let i = 0; i < 8 && p; i++, p = p.parentElement) { if (p.onclick || p.tagName === "BUTTON") { p.click(); return; } }
  });
  await sayfa.waitForTimeout(1200);
  const kart = () => sayfa.evaluate(() => {
    const y = [...document.querySelectorAll("[data-hammadde-yapi]")].find((x) => x.getBoundingClientRect().width > 0);
    const gor = (s) => [...document.querySelectorAll(s)].some((x) => x.getBoundingClientRect().width > 0);
    return { yapi: y ? y.getAttribute("data-hammadde-yapi") : null, metin: y ? y.innerText.replace(/\s+/g, " ").trim() : null,
      renkEkle: gor("[data-kart-renk-ekle-ac]"), bedenEkle: gor("[data-kart-beden-ekle-ac]"), boyutEkle: gor("[data-kart-boyut-ekle-ac]"), renksizAta: gor("[data-renksiz-ata-ac]") };
  });
  sonuc.kart = await kart();
  if (paketKurulu) {
    // 4a. Düzelt → Renkli · Ölçüsüz: sunucu KR121.
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-hy-ac]")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(300);
    const sec = (veri, deger) => sayfa.evaluate(({ veri, deger }) => {
      const s = [...document.querySelectorAll(`[data-hy-secim="${veri}"]`)].find((x) => x.getBoundingClientRect().width > 0);
      const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(s, deger); s.dispatchEvent(new Event("change", { bubbles: true }));
    }, { veri, deger });
    await sec("renk", "renkli");
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-hy-kaydet]")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(800);
    const u1 = ((await depoOku(sayfa, "stok:items")) || []).find((p) => p.ad === "Sünger Test");
    sonuc.ret = { ileti: await toastOku(sayfa), kart: u1 ? `${u1.renkKullanimi}/${u1.olcuKullanimi}` : null, gonderilen: rpcGovdeleri[0] ? `${rpcGovdeleri[0].p_eski_renk}/${rpcGovdeleri[0].p_eski_olcu} → ${rpcGovdeleri[0].p_yeni_renk}/${rpcGovdeleri[0].p_yeni_olcu}` : null };
    // 4b. İkinci deneme: kabul.
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-hy-kaydet]")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
    await sayfa.waitForTimeout(1000);
    const u2 = ((await depoOku(sayfa, "stok:items")) || []).find((p) => p.ad === "Sünger Test");
    sonuc.kabul = { kart: u2 ? `${u2.renkKullanimi}/${u2.olcuKullanimi}` : null, ekran: await kart() };
  }
  sonuc.hatalar = hatalar;
  await tarayici.close();
  return sonuc;
}

(async () => {
  const kurulu = await calistir(true);
  const kurulmamis = await calistir(false);
  console.log(JSON.stringify({ kurulu, kurulmamis }, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
