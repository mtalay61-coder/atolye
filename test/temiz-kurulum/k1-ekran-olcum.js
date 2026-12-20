// K-1 EKRAN ÖLÇÜMÜ — ölçüm gövdesi (k1-ekran.js hazırlığından sonra çağrılır). Ayrıntı ve amaç k1-ekran.js başında.
"use strict";
const path = require("path");
// KALICI YEREL DEPO (7a-ekran.js ile aynı kalıp): sınama düzeneğinin `window.storage` taklidi her yüklemede tohumdan yeniden kurulur; gerçek
// cihazdaki IndexedDB yeniden yüklemede korunur. Çıkış / giriş ve yenileme sayfayı yeniden yüklediği için depo localStorage'a yansıtılır.
const KALICI = () => {
  const A = "__k1e_depo";
  let kutu = {}; try { kutu = JSON.parse(localStorage.getItem(A) || "{}") || {}; } catch (e) { kutu = {}; }
  const yaz = () => localStorage.setItem(A, JSON.stringify(kutu));
  window.__depo = kutu;
  window.storage = {
    async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
    async set(a, d) { kutu[a] = String(d); yaz(); return { key: a, value: String(d), shared: true }; },
    async delete(a) { delete kutu[a]; yaz(); return { key: a, deleted: true, shared: true }; },
    async list(on = "") { return { keys: Object.keys(kutu).filter((k) => k.startsWith(on)), prefix: on, shared: true }; },
  };
};

async function calistir(X) {
  const { DB, c, yaz, olc, not, kisa, bekle, sizanlar, ekranAc, girisYap, O, GORUNTU, deger } = X;
  const goruntu = (s, ad) => s.screenshot({ path: path.join(GORUNTU, `${ad}.png`), fullPage: false }).catch(() => {});
  const metin = (s) => s.evaluate(() => document.body.innerText);
  const toast = (s) => s.evaluate(() => [...document.querySelectorAll("[data-toast]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | "));
  // Yazma istekleri (GET dışı): yol + kısa gövde + yanıt kodu — yeniden gönderim ve kullanıcı değişiminde kimin adına gittiği buradan sayılır.
  const istekler = [];
  const izle = (s, etiket) => {
    s.on("request", (q) => { if (q.method() !== "GET" && /\/(rest|auth)\/v1\//.test(q.url())) istekler.push({ etiket: etiket(), yol: new URL(q.url()).pathname.replace(/^\/rest\/v1\//, ""), govde: String(q.postData() || ""), q }); });
    s.on("response", (y) => { const r = istekler.find((x) => x.q === y.request()); if (r) r.kod = y.status(); });
  };
  const yerelDepo = (s) => s.evaluate(() => Object.fromEntries(Object.keys(window.__depo || {}).map((k) => [k, String(window.__depo[k])])));
  const bekleyenOzet = async (s) => {
    const d = await yerelDepo(s);
    const ls = await s.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /^bekleyen/.test(k)).map((k) => [k, localStorage.getItem(k)])));
    return [...Object.keys(d).filter((k) => /^bekleyen/.test(k) || /@park/.test(k)).map((k) => `depo ${k}=${kisa(d[k], 160)}`),
      ...Object.keys(ls).filter((k) => ls[k] && ls[k] !== "{}" && ls[k] !== "[]").map((k) => `ls ${k}=${kisa(ls[k], 260)}`)];
  };
  async function cikisGiris(s, ad) {
    await s.evaluate(() => { const b = document.querySelector('[title="Çıkış Yap"]'); if (b) b.click(); });
    await bekle(s, 2500);
    for (let i = 0; i < 2; i++) {
      const bos = await s.evaluate(() => !!window.__App && !!document.getElementById("kok") && !document.getElementById("kok").childElementCount).catch(() => false);
      if (!bos) break;
      await s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); }).catch(() => {});
      await bekle(s, 2500);
    }
    for (let i = 0; i < 40; i++) { if ((await s.locator('input[type="password"]:visible').count()) || (await s.locator("[data-nav]").count())) break; await bekle(s, 500); }
    await girisYap(s, ad); await bekle(s, 1500);
    for (let i = 0, bos = 0; i < 30; i++) {
      const d = await s.evaluate(() => ({ menu: !!document.querySelector("[data-nav]"), yuk: document.body.innerText.includes("Yükleniyor"),
        sifre: [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null),
        bosKok: !!window.__App && !!document.getElementById("kok") && !document.getElementById("kok").childElementCount })).catch(() => ({}));
      if (d.menu && !d.yuk) break;
      if (d.sifre) { await girisYap(s, ad); continue; }
      bos = d.bosKok ? bos + 1 : 0;
      if (bos >= 2) { bos = 0; await s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); }).catch(() => {}); }
      await bekle(s, 1000);
    }
    await bekle(s, 3000);
    return s.evaluate(() => (JSON.parse(localStorage.getItem("atolye:oturum") || "{}").email || "-"));
  }
  const cariAc = async (s, unvan) => {
    await O.modulAc(s, "Cari"); await bekle(s, 1200);
    await s.locator(`button:has-text("${unvan}")`).first().click().catch(() => {});
    await bekle(s, 1200);
  };

  // ═══════ B2 hareketli cari — önce Yönetici (kontrol: gerçek tutar görünmeli), sonra fiyatsiz ═══════
  const cariEkranlari = async (s, kim) => {
    const r = {};
    await O.modulAc(s, "Cari"); await bekle(s, 1500);
    r.liste = await metin(s); await goruntu(s, `b2-${kim}-liste`);
    r.listeToplam = await s.evaluate(() => [...document.querySelectorAll("[data-cari-liste-toplam]")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" | "));
    await s.locator('button:has-text("K1E Müşteri")').first().click().catch(() => {}); await bekle(s, 1500);
    r.kart = await metin(s); await goruntu(s, `b2-${kim}-kart`);
    for (const sek of await s.evaluate(() => [...document.querySelectorAll("[data-cari-sekme]")].filter((x) => x.offsetParent).map((x) => x.getAttribute("data-cari-sekme")))) {
      await s.locator(`[data-cari-sekme="${sek}"]:visible`).first().click().catch(() => {}); await bekle(s, 1000);
      r[`sekme:${sek}`] = await metin(s); await goruntu(s, `b2-${kim}-sekme-${sek}`);
    }
    await O.modulAc(s, "Cari"); await bekle(s, 800);
    await s.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent.trim() === "Raporlar"); if (b) b.click(); });
    await bekle(s, 1500); r.raporlar = await metin(s); await goruntu(s, `b2-${kim}-raporlar`);
    // Mutabakat: dönem sonu fikstür hareketlerini (17.12.2026) kapsasın; iki defter ayrı ölçülür. Gizli bakiye "bakiyesi olan" sayılıyor mu?
    try {
      await O.modulAc(s, "Cari Mutabakat"); await bekle(s, 1200);
      await s.locator('input[type="date"]:visible').first().fill("2026-12-31").catch(() => {}); await bekle(s, 600);
      for (const df of ["Genel", "Resmi"]) {
        await s.evaluate((d) => { const sel = [...document.querySelectorAll("select")].find((x) => x.offsetParent && [...x.options].some((o) => o.value === d || o.text === d) && [...x.options].some((o) => /Resmi/.test(o.text)));
          if (sel) { const o = [...sel.options].find((o) => o.value === d || o.text === d); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(sel, o.value); sel.dispatchEvent(new Event("change", { bubbles: true })); } }, df);
        await bekle(s, 1000);
        r[`mutabakat-${df}`] = await metin(s); await goruntu(s, `b2-${kim}-mutabakat-${df}`);
      }
    } catch (e) { r.mutabakat = `menüde yok (${kisa(e.message, 60)})`; }
    const d = await yerelDepo(s);
    r.cihaz = Object.keys(d).filter((k) => sizanlar(d[k]).length).map((k) => `${k}:[${sizanlar(d[k]).join(",")}]`);
    return r;
  };
  // K1E_YALNIZ=M13: yalnız M13 ekran fazı (geliştirme sırasında hızlı koşu; kabul koşusu tam takımdır).
  // K1E_YALNIZ=ILETI: yalnız 962 iletilerinin kısa ekran ölçümü (k1-ekran-ileti.js; 963 turunda kullanıcı: "tam regresyonu tekrar çalıştırma").
  if (process.env.K1E_YALNIZ === "ILETI") return require("./k1-ekran-ileti.js").ileti({ ...X, KALICI, goruntu });
  // K1E_YALNIZ=RETAYRIM: K-249-6 ret → kabul ayrımı, yenileme ve kullanıcı değişimi (k1-ekran-ret-ayrimi.js; 964 turu).
  if (process.env.K1E_YALNIZ === "RETAYRIM") return require("./k1-ekran-ret-ayrimi.js").retAyrimi({ ...X, KALICI, goruntu, izle, istekler, cikisGiris });
  // K1E_YALNIZ=PARKFIRMA: 964 firma engeli (inceleme defteri) + park / firma değişimi (k1-ekran-park-firma.js; 965 turu, 964 paketiyle).
  if (process.env.K1E_YALNIZ === "PARKFIRMA") return require("./k1-ekran-park-firma.js").parkFirma({ ...X, KALICI, goruntu, izle, istekler, cikisGiris });
  // K1E_YALNIZ=KASA: M21 kasa / banka silme ekran yolu (k1-ekran-kasa.js; 21 Aralık, istemci 1.744.977; K1E_M14=1 ile, M21 fazın içinde kurulur).
  if (process.env.K1E_YALNIZ === "KASA") return require("./k1-ekran-kasa.js").kasaEkran({ ...X, KALICI, goruntu, izle, istekler });
  // K1E_YALNIZ=COP: M14 3. tur çöp kutusu etiketleri + cop_sil + M14 geri alındıktan sonra 967'nin durması (k1-ekran-cop.js; K1E_M14=1 ile).
  if (process.env.K1E_YALNIZ === "COP") return require("./k1-ekran-cop.js").copEkran({ ...X, KALICI, goruntu, izle, istekler });
  // K1E_YALNIZ=ONAY: M15 onay istekleri + çek görselleri tarayıcı yolu (k1-ekran-onay.js; 5. tur, istemci 1.744.970; M15 fazın içinde kurulur).
  // K1E_YALNIZ=ONAYYK: onay kararının yanıt kaybı (k1-ekran-onay-yanit.js; 19 Aralık, son paket sonrası).
  // K1E_YALNIZ=ONAYKS: onay çözümleyicisinin iki kesinti noktası (k1-ekran-onay-kesinti.js; 19 Aralık, DENE öncesi).
  if (process.env.K1E_YALNIZ === "ONAYKS") return require("./k1-ekran-onay-kesinti.js").onayKesinti({ ...X, KALICI, goruntu, izle, istekler });
  if (process.env.K1E_YALNIZ === "ONAYYK") return require("./k1-ekran-onay-yanit.js").onayYanitKaybi({ ...X, KALICI, goruntu, izle, istekler });
  if (process.env.K1E_YALNIZ === "ONAY") return require("./k1-ekran-onay.js").onayEkran({ ...X, KALICI, goruntu, izle, istekler });
  if (process.env.K1E_YALNIZ === "M13") return require("./k1-ekran-m13.js").m13({ ...X, KALICI, izle, istekler, bekleyenOzet, cikisGiris, cariAc, toast, metin, goruntu, yerelDepo });
  let Y = {};
  {
    const e = await ekranAc(DB, { kullanici: "Yönetici", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
    await bekle(s, 1500);
    const y = await cariEkranlari(s, "yonetici"); Y = y;
    const yer = Object.entries(y).filter(([k]) => k !== "cihaz").map(([k, v]) => `${k}:[${sizanlar(v).join(",")}]`);
    olc("B2-0 Yönetici (kontrol) cari ekranlarında gerçek tutar", "net 3086,53 ve hareket tutarları görünür", kisa(yer.join(" "), 600), sizanlar(y.liste + y.kart).length > 0);
    not(`Yönetici liste toplamı: ${kisa(y.listeToplam, 200)}`);
    for (const df of ["Genel", "Resmi"]) not(`Yönetici mutabakat ${df}: ${kisa((String(y[`mutabakat-${df}`] || "").match(/bakiyesi olan[^\n]*|K1E[^\n]*\n?[^\n]*/g) || []).join(" ; "), 200)}`);
    await e.tarayici.close();
  }
  {
    const e = await ekranAc(DB, { kullanici: "fiyatsiz", adres: O.TEST_KOK + "test.html" }); const s = e.sayfa;
    await bekle(s, 1500);
    const f = await cariEkranlari(s, "fiyatsiz");
    for (const [k, v] of Object.entries(f)) {
      if (k === "cihaz" || k === "listeToplam") continue;
      const sz = sizanlar(v);
      const ozet = kisa((String(v).match(/(Alacak|Borç|Net|Genel|Resmi|Bakiye|Toplam)[^\n]{0,40}/g) || []).slice(0, 8).join(" ; "), 300);
      olc(`B2 fiyatsiz ${k}: tutar sızıntısı`, "ayırt edici tutarların hiçbiri yok", sz.length ? `SIZAN ${sz.join(",")}` : `yok — ${ozet}`, sz.length === 0);
      const yanlisSifir = /(Alacak|Borç|Net|Genel|Resmi|Bakiye)\s*:?\s*0(,00)?\s*(₺|TL|\$|USD)/.test(String(v));
      if (yanlisSifir) olc(`B2 fiyatsiz ${k}: gizli tutar 0 gösteriliyor mu`, "gizli / — (0 değil)", kisa((String(v).match(/(Alacak|Borç|Net|Genel|Resmi|Bakiye)\s*:?\s*0(,00)?\s*(₺|TL|\$|USD)[^\n]{0,20}/g) || []).join(" ; "), 200), false);
    }
    olc("B2 fiyatsiz liste başlığı toplamı", "gizli", kisa(f.listeToplam, 200), /gizli/.test(f.listeToplam) && !sizanlar(f.listeToplam).length);
    for (const df of ["Genel", "Resmi"]) {
      const v = String(f[`mutabakat-${df}`] || ""); const yv = String(Y[`mutabakat-${df}`] || "");
      const sayi = (t) => ((t.match(/bakiyesi olan (\d+) cari/) || [])[1] || "?");
      olc(`B2 fiyatsiz Cari Mutabakat ${df} (31.12.2026): gizli bakiyeli cari listede`, `Yönetici ile aynı cari sayısı (${sayi(yv)}), tutar gizli`,
        `${sayi(v)} cari · ${kisa((v.match(/K1E[^\n]*/g) || []).join(" ; "), 120)}`, sayi(v) === sayi(yv) && !sizanlar(v).length);
    }
    olc("B2 fiyatsiz cihaz kopyasında tutar", "yok", f.cihaz.length ? f.cihaz.join(" ") : "yok", f.cihaz.length === 0);
    await e.tarayici.close();
  }
  if (process.env.K1E_YALNIZ === "B2") return;
  await require("./k1-ekran-b1.js").b1({ ...X, KALICI, izle, istekler, bekleyenOzet, cikisGiris, cariAc, toast, metin, goruntu, yerelDepo });
  // M13 ekran fazı (19 Aralık, 961): okuma kısıtı + sipariş güncelleme + Fiyat Listesi Kaydet. B1 SONRASI koşar (B1 fikstürü değiştirmez;
  // M13 fazı kendi gizli değerlerini ekler — B1/B2/B3 ölçümleri bu değerlerden etkilenmesin).
  await require("./k1-ekran-m13.js").m13({ ...X, KALICI, izle, istekler, bekleyenOzet, cikisGiris, cariAc, toast, metin, goruntu, yerelDepo });
}
module.exports = { calistir };
