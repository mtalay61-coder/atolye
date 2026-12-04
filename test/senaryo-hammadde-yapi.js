// SENARYO — HAMMADDE RENK / ÖLÇÜ KULLANIMI (4 Aralık, v1.744.116; tasarım 155, sunucu paketi 156).
// Kullanıcı: "Hammadde baştan belirlensin, renk beden kullanımını onaylıyorum" · kilit: "kullanılmadıysa düzeltilebilir".
// Ölçülenler:
//   1. Renk kullanımı seçilmeden matris kurulmaz (ileti); Renkli seçilip renk seçilmezse de kurulmaz.
//   2. Renksiz + "beden/ölçü yok" ile açılan kart alanları taşır (sunucu paketi kurulu: hy_surum = 2).
//   3. Kartta "Renk / ölçü kullanımı: Renksiz · Ölçüsüz"; Renk Ekle, Beden Ekle, Boyut Ekle düğmeleri yok.
//   4. Düzelt → sunucu KR121 ile reddederse ileti olduğu gibi gösterilir, kart değişmez; kabul ederse kart sunucunun değerini alır.
//   5. Paket kurulu değilse (hy_surum yok) kart alanlar OLMADAN açılır ve kullanıcıya söylenir.
//   6. Paket kurulu değilken kartta "Belirle" açık nedenle durur: işlev çağrılmaz, kart ve ekran değişmez, kaydedildi iletisi yok.
//      Paket sorudan sonra kaldırılmışsa (işlev 404 / PGRST202) aynı neden; yine hiçbir şey değişmez.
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
  // Paket durumu senaryo içinde değişebilir (kurulmamış koşuda 2. adım: hy_surum "2" der ama işlev yok — paket sorudan sonra kaldırıldı).
  const durum = { surum: paketKurulu, islevYok: !paketKurulu };
  const yok = (r, ad) => r.fulfill({ status: 404, contentType: "application/json",
    body: JSON.stringify({ code: "PGRST202", details: null, hint: null, message: `Could not find the function public.${ad} without parameters in the schema cache` }) });
  const onceRota = async (sayfa) => {
    await sayfa.route("**/rest/v1/rpc/hy_surum**", (r) => durum.surum ? r.fulfill({ status: 200, contentType: "application/json", body: "2" }) : yok(r, "hy_surum"));
    await sayfa.route("**/rest/v1/rpc/hy_kart_kullanim_degistir**", (r) => {
      rpcSayisi++; const g = JSON.parse(r.request().postData() || "{}"); rpcGovdeleri.push(g);
      if (durum.islevYok) return yok(r, "hy_kart_kullanim_degistir");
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
  // KART SUNUCUYA GİTMİŞ SAYILIR (v1.744.120). Bu senaryo ağsız: kartı açan yazma hiç gitmez, bekleyen defterde durur — 1.744.120'de Belirle
  // böyle kartta hiçbir şey göndermeden durur (057 `hyKartYazmasiGitmediMi`; gerçek PG ile ekran-hammadde-yapi-bekleyen.js 7. adım).
  // Aşağıdaki adımlar işlevin yanıtlarını (KR121, kabul, 404) sınadığı için kart "gitmiş" kurulur: bu kartın bekleyen kaydı defterden düşülür.
  sonuc.bekleyenVardi = await sayfa.evaluate(() => { const d = JSON.parse(localStorage.getItem("bekleyen:kayitlar") || "{}"); const v = Object.keys(((d.urunler || {}).ana) || {}).length > 0;
    localStorage.removeItem("bekleyen:kayitlar"); localStorage.removeItem("bekleyen:yazma"); return v; });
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
    // v1.744.120: başarıda kart ekrana SUNUCU OKUMASIYLA gelir (100 `stokuSunucudanUygula`), istemci ikinci ürün yazması yapmaz. Bu senaryo
    // ağsız koşuyor (bulut okuması düşer): kart yerelde DEĞİŞMEZ, ileti "sunucuda kaydedildi; ekran şu an güncellenemedi … bağlantı
    // düzelince kendiliğinden güncellenecek" der (okuma düzelince yeniden denenir — gerçek PG: ekran-hammadde-yapi-bekleyen.js 9). Başarılı okuma
    // yolu gerçek PG ile test/inceleme/ekran-hammadde-yapi-surum.js'te sınanır (ekran sunucu değerini alır, PATCH yok, şerit yok).
    sonuc.kabul = { ileti: await toastOku(sayfa), kart: u2 ? `${u2.renkKullanimi}/${u2.olcuKullanimi}` : null, ekran: await kart() };
  }
  if (!paketKurulu) {
    // 2a. PAKET YOK, "Belirle" → Renksiz · Ölçüsüz → Kaydet: açık neden, işlev ÇAĞRILMAZ, kart ve ekran değişmez.
    const ac = () => sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-hy-ac]")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); return !!b; });
    const sec = (veri, deger) => sayfa.evaluate(({ veri, deger }) => {
      const s = [...document.querySelectorAll(`[data-hy-secim="${veri}"]`)].find((x) => x.getBoundingClientRect().width > 0);
      const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(s, deger); s.dispatchEvent(new Event("change", { bubbles: true }));
    }, { veri, deger });
    const kaydetTikla = () => sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-hy-kaydet]")].find((x) => x.getBoundingClientRect().width > 0); if (b) b.click(); });
    const durumOku = async () => {
      const u0 = ((await depoOku(sayfa, "stok:items")) || []).find((p) => p.ad === "Sünger Test");
      const ekran = await kart();
      return { ileti: await toastOku(sayfa), kart: u0 ? `${u0.renkKullanimi || "∅"}/${u0.olcuKullanimi || "∅"}` : null, ekranYapi: ekran.yapi, ekranMetin: ekran.metin,
        secimAcik: await sayfa.evaluate(() => [...document.querySelectorAll("[data-hy-kaydet]")].some((x) => x.getBoundingClientRect().width > 0)), islevCagrisi: rpcSayisi };
    };
    sonuc.belirleAcildi = await ac();
    await sayfa.waitForTimeout(300);
    await sec("renk", "renksiz"); await sec("olcu", "olcusuz");
    await kaydetTikla();
    await sayfa.waitForTimeout(900);
    sonuc.paketYokBelirle = await durumOku();
    // 2b. Paket SORUDAN SONRA kaldırılmış: hy_surum "2" der, işlev 404 (PGRST202) → aynı açık neden; kart / ekran değişmez.
    durum.surum = true;
    await kaydetTikla();
    await sayfa.waitForTimeout(900);
    sonuc.islevBulunamadi = await durumOku();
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
