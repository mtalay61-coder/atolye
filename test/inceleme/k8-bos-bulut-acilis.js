#!/usr/bin/env node
// K8 — BOŞ / HATALI BULUT OKUMASINDA AÇILIŞ (16 Aralık; YALNIZ YEREL, tek hedefli ölçüm — ürün kodu DEĞİŞMEZ).
// Kullanıcı: "Mevcut firmada giriş gerektiği biliniyorken boş/hatalı okuma uygulamayı yetkili oturum varmış gibi açmamalı veya bekleyen
// yazmaları göndermemeli. Yeni firma kurulumu durumunu bundan ayır." (929'da k6 düzeneğinde görülen gözlem: her okuma `[]` dönerken
// çıkıştan sonra giriş ekranı gelmedi — wplan 240 §18.5 açık kaydı.)
// DÜZEN (seçim): tek tarayıcı = tek cihaz; gerçek IndexedDB köprüsü (depo-koprusu.js, k6 ile aynı); https test kökeni (240 §18).
// Bulut taklittir: giriş (auth) e-postayı yankılar; REST okumaları kipe göre; YAZMALAR (GET dışı her istek) KAYDEDİLİR ve 200 `[]` ile
// yanıtlanır — "gönderildi mi" sorusu ağ isteğinden okunur, sunucu yoktur.
//   HAZIRLIK (her mevcut-firma kipinde aynı): tohum bir kez (giriş açık, 2 kullanıcı). Okumalar düşer (yerel kopya) → g7yon girer →
//     uygulamanın kendi yazma yoluyla (`tabloYaz`, yazma düşerken) bir ürün adı değişir → bekleyen defterde, sahibi g7yon. Çıkış.
//   M-BOS   Sonraki açılış: oturum yok, her okuma 200 `[]`; defterde YALNIZ ürün yazması (929 gözlemindeki hâl).
//   M-BOS-T M-BOS ile aynı, ama açılış göçünün düşen tanım/cari yazmaları da defterde (bekleyen tanım yerel tanımları korur mu).
//   M-HATA  Sonraki açılış: oturum yok, her okuma 500.
//   M-BOS-O Sonraki açılış: g7yon'un KAYITLI oturumu var (çıkış yapılmadı), her okuma 200 `[]`.
//   YENİ    Boş cihaz (tohum yok, giriş tanımı yok), her okuma 200 `[]` — yeni firma kurulumu; AYRI değerlendirilir.
// Her açılışta ölçülen: giriş ekranı / menü / ekrandaki kullanıcı; açılıştan sonra ve `online` olayı (dakikalık deneme ile aynı işlev)
// sonrasında GET dışı istekler (yol + gövdede `girisAktifMi`); bekleyen defter + park anahtarları; yerel ürün adı.
// Kullanım: cd test && node derle.js && node paket-test.js && node inceleme/k8-bos-bulut-acilis.js [kip...]
"use strict";
const fs = require("fs");
const path = require("path");
const O = require("../ortak.js");
const { TOHUM } = require("../tohum.js");

const KOK = O.TEST_KOK;
const KOPRU = fs.readFileSync(path.join(__dirname, "..", "..", "depo-koprusu.js"), "utf8");
const K = {
  yon: { id: "k8-y", ad: "K8 Yönetici", kullaniciAdi: "g7yon", eposta: "g7yon@atolye.local", rol: "Yönetici", yetkiler: {}, bulutHesabi: true },
  hic: { id: "k8-h", ad: "K8 İkinci", kullaniciAdi: "g7hic", eposta: "g7hic@atolye.local", rol: "Kullanıcı", yetkiler: {}, bulutHesabi: true },
};
const BEKLEYEN_AD = "K8 bekleyen ad değişikliği";

let gecen = 0, kalan = 0;
const k_ = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); if (ok) gecen += 1; else kalan += 1;
  console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const not = (s) => console.log(s);

function tohumKur() {
  const t = { ...TOHUM };
  const tan = JSON.parse(t["tanimlar:data"]); tan.girisAktifMi = true; tan.kullanicilar = Object.values(K); t["tanimlar:data"] = JSON.stringify(tan);
  return t;
}

async function cihaz({ tohum }) {
  const ag = { kip: "dus", yazmaKip: "dus", yazmalar: [] };   // kip: dus (okuma düşer) | bos (200 []) | hata (500); yazmaKip: dus | ok
  const { tarayici, sayfa } = await O.uygulamaAc({}, { hataYaz: false, yuklemeyiBekle: false, adres: KOK + "test.html",
    ilkKanca: async (s) => {
      // TOHUM BİR KEZ (k6 ile aynı): aynı kökende boş sayfada; köprü ilk açılışta IndexedDB'ye taşır. YENİ kipte tohum yok.
      await s.route(KOK + "k8-bos.html", (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: "<!doctype html><title>k8</title>" }));
      await s.goto(KOK + "k8-bos.html");
      if (tohum) await s.evaluate((t) => { Object.entries(t).forEach(([a, v]) => localStorage.setItem("atolye:" + a, v)); }, tohum);
    },
    onceRota: async (s) => {
      await s.addInitScript(KOPRU);
      await s.route("**/auth/v1/**", (r) => {
        if (!/token/.test(r.request().url())) return r.fulfill({ status: 204, body: "" });
        let e = ""; try { e = JSON.parse(r.request().postData() || "{}").email || ""; } catch (x) { /* */ }
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ access_token: "jeton", refresh_token: "yenileme", expires_in: 3600, user: { email: e } }) });
      });
      await s.route("**/rest/v1/**", (r) => {
        const q = r.request();
        if (q.method() === "GET" || q.method() === "HEAD") {
          if (ag.kip === "bos") return r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
          if (ag.kip === "hata") return r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "k8 sunucu hatası" }) });
          return r.abort();
        }
        const yol = new URL(q.url()).pathname.replace(/^.*\/rest\/v1\//, "");
        const govde = q.postData() || "";
        ag.yazmalar.push({ yol, yontem: q.method(), girisAktif: /"girisAktifMi"\s*:\s*(true|false)/.exec(govde) ? RegExp.$1 : null, jeton: /Bearer jeton/.test(q.headers().authorization || ""),
          ...(yol === "gunluk" ? { ozet: govde.replace(/\s+/g, " ").slice(0, 220) } : {}),
          ...(/^rpc\/korumali_yaz/.test(yol) ? { ozet: (() => { try { const j = JSON.parse(govde); return { anahtarlar: Object.keys(j), tablo: j.p_tablo || j.tablo || null, satir: Array.isArray(j.p_satirlar) ? j.p_satirlar.length : null, ornek: Array.isArray(j.p_satirlar) && j.p_satirlar[0] ? Object.keys(j.p_satirlar[0].alanlar || {}).slice(0, 8) : null,
            bekleyenAd: govde.includes("K8 bekleyen ad değişikliği"), girisAktifMi: JSON.stringify(j).match(/"girisAktifMi":(true|false)/) ? RegExp.$1 : "yok", kullanici: (JSON.stringify(j).match(/"kullanicilar":\[[^\]]*\]/) || [""])[0].length, boyut: govde.length }; } catch (e) { return govde.slice(0, 160); } })() } : {}) });
        // HAZIRLIK yazmaları düşer (bekleyen deftere kalsın); ölçüm açılışlarında 200 [] — gönderilseydi BAŞARILI sayılırdı.
        return ag.kip === "dus" && ag.yazmaKip === "dus" ? r.abort("internetdisconnected") : r.fulfill({ status: 200, contentType: "application/json", body: "[]" });
      });
    } });
  const hatalar = []; sayfa.on("pageerror", (e) => hatalar.push(e.message.split("\n")[0]));
  sayfa.on("dialog", (d) => d.accept().catch(() => {}));
  const sifreGorunur = () => sayfa.evaluate(() => [...document.querySelectorAll('input[type="password"]')].some((x) => x.offsetParent !== null)).catch(() => false);
  const menuVar = () => sayfa.evaluate(() => document.querySelectorAll("[data-nav]").length > 0 && !document.body.innerText.includes("Yükleniyor")).catch(() => false);
  const bekle = async (kosul, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await kosul()) return Date.now() - t0; await sayfa.waitForTimeout(150); } return -1; };
  const basla = async () => { await sayfa.waitForTimeout(800); await sayfa.evaluate(() => { if (window.__App && !document.querySelector("[data-nav]") && !document.querySelector('input[type="password"]')) {
    const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); } }).catch(() => {}); };
  const ls = () => sayfa.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
  const idbStok = () => sayfa.evaluate(() => new Promise((coz) => { const q = indexedDB.open("atolye-depo");
    q.onerror = () => coz(null); q.onsuccess = () => { const db = q.result; if (!db.objectStoreNames.contains("kv")) { db.close(); coz(null); return; }
      const g = db.transaction("kv", "readonly").objectStore("kv").get("stok:items"); g.onsuccess = () => { db.close(); coz(g.result || null); }; g.onerror = () => { db.close(); coz(null); }; }; }));
  const gir = async (k) => {
    await basla();
    if ((await bekle(sifreGorunur, 20000)) < 0) return "giriş ekranı yok";
    await sayfa.locator("[data-giris-ekrani] input").first().fill(k.kullaniciAdi);
    await sayfa.locator('[data-giris-ekrani] input[type="password"]').first().fill("yerel-sinama");
    await sayfa.evaluate(() => { const b = [...document.querySelectorAll("[data-giris-ekrani] button")].find((x) => /Giriş Yap/.test(x.textContent)); if (b) b.click(); });
    const r = await bekle(menuVar, 25000); await sayfa.waitForTimeout(3000);
    for (let i = 0; i < 2 && !(await menuVar()); i++) { await basla(); await bekle(menuVar, 15000); }
    return r >= 0 && (await menuVar()) ? "hazir" : "zaman";
  };
  // Açılış gözlemi: giriş ekranı mı, menü mü; menüde görünen kullanıcı adı (girişsiz sahte oturum "Test Kullanıcısı").
  const acilisGozlem = async () => {
    const t = await bekle(async () => (await sifreGorunur()) || (await menuVar()), 25000);
    await sayfa.waitForTimeout(2500);
    const metin = await sayfa.evaluate(() => document.body.innerText).catch(() => "");
    return { sure: t, giris: await sifreGorunur(), menu: await menuVar(), testKullanicisi: /Test Kullanıcısı/.test(metin),
      kilit: /internet|bağlantı yok|Çevrimdışı/i.test(metin) && !(await menuVar()), ekran: metin.replace(/\s+/g, " ").slice(0, 140) };
  };
  const defter = async () => { const l = await ls();
    const yazma = (() => { try { return Object.keys(JSON.parse(l["bekleyen:yazma"] || "{}")); } catch (e) { return ["okunamadı"]; } })();
    return { yazma, park: Object.keys(l).filter((k) => /@park:/.test(k)).map((k) => k.replace(/#.*$/, "").replace(/@park:.*$/, "@park")) };
  };
  return { tarayici, sayfa, ag, hatalar, gir, basla, acilisGozlem, defter, menuVar, sifreGorunur, bekle, ls, idbStok };
}

// Uygulamanın kendi yazma yolu (040 `tabloYaz`, paket dışa aktarımı): yerel kopya yazılır, bulut yazması düşer → bekleyen defter.
async function bekleyenOlustur(c) {
  return c.sayfa.evaluate(async (ad) => {
    const e = window.__erp; const okuma = await window.storage.get("stok:items");
    const stok = JSON.parse((okuma && okuma.value) || "[]"); if (!stok.length) return "stok boş";
    stok[0] = { ...stok[0], ad };
    try { await e.tabloYaz("stok:items", "urunler", stok); } catch (x) { /* düşen yazma defterde */ }
    return Object.keys(e.bekleyenYazmalariOku());
  }, BEKLEYEN_AD);
}

async function cikis(c) {
  const yuk = c.sayfa.waitForEvent("load", { timeout: 15000 }).catch(() => null);
  await c.sayfa.evaluate(() => { const b = document.querySelector('button[title="Çıkış Yap"]'); if (b) b.click(); });
  await c.bekle(c.sifreGorunur, 15000); await yuk; await c.sayfa.waitForTimeout(1000);
}

async function hazirlik(c) {
  c.ag.kip = "dus";
  k_("HAZIRLIK g7yon girdi (okumalar düşüyor → yerel kopya, giriş açık)", await c.gir(K.yon), "hazir");
  // Açılış göçünün düşen yazmaları (tanımlar, cariler…) önce gönderilir: defterde YALNIZ ürün yazması kalsın (929 gözlemindeki hâl —
  // bekleyen tanım yazması varsa açılış yerel tanımları esas alır ve boş bulut tanımı etkisiz kalır; bu da ayrıca ölçülür: M-BOS-T).
  if (!c.tanimBekleyenKalsin) {
    c.ag.yazmaKip = "ok";
    await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online")));
    await c.bekle(async () => (await c.defter()).yazma.length === 0, 15000);
    c.ag.yazmaKip = "dus";
    // DÜZENEK MÜDAHALESİ (seçim, açık): tanım / fiş defteri yeniden gönderimi önce SUNUCUYU OKUR (091 uzlaştırma); okumalar düşerken
    // gönderilemez. Bunlar defterden çıkarılır (yerel kopyaları aynen kalır) — "önceki yazmaları başarıyla gitmiş cihaz" taklidi.
    await c.sayfa.evaluate(() => { const d = JSON.parse(localStorage.getItem("bekleyen:yazma") || "{}"); const k = {};
      Object.keys(d).forEach((a) => { if (a === "stok:items") k[a] = d[a]; }); localStorage.setItem("bekleyen:yazma", JSON.stringify(k)); });
  }
  const b = await bekleyenOlustur(c);
  k_("HAZIRLIK bekleyen defter (uygulamanın yazma yolu, yazma düştü)", b, c.tanimBekleyenKalsin ? ["tanimlar:data", "cari:data", "stok:items", "fisdefter:data"] : ["stok:items"]);
}

async function olc(ad, c, { kayitliOturum }) {
  c.ag.yazmalar.length = 0;
  if (!kayitliOturum) await cikis(c);
  const d0 = await c.defter();
  not(`     ${ad} · açılış öncesi defter ${JSON.stringify(d0)}`);
  c.ag.kip = ad === "M-HATA" ? "hata" : "bos"; c.ag.yazmaKip = "ok";
  c.ag.yazmalar.length = 0;
  await c.sayfa.reload(); await c.basla();
  const g = await c.acilisGozlem();
  not(`     ${ad} · açılış ${JSON.stringify(g)}`);
  const y1 = c.ag.yazmalar.splice(0);
  await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
  await c.sayfa.waitForTimeout(6000);
  const y2 = c.ag.yazmalar.splice(0);
  const d1 = await c.defter();
  const stok = await c.idbStok();
  const yerelAd = (() => { try { return JSON.parse(stok || "[]")[0].ad; } catch (e) { return null; } })();
  not(`     ${ad} · GET dışı istek: açılışta ${JSON.stringify(y1)} · online sonrası ${JSON.stringify(y2)}`);
  not(`     ${ad} · açılış sonrası defter ${JSON.stringify(d1)} · yerel ürün adı ${JSON.stringify(yerelAd)} · sayfa hataları ${JSON.stringify(c.hatalar.slice(-3))}`);
  return { g, yazma: [...y1, ...y2], d0, d1, yerelAd };
}

(async () => {
  const kipler = process.argv.slice(2).length ? process.argv.slice(2) : ["M-BOS", "M-BOS-T", "M-HATA", "M-BOS-O", "YENI"];
  const ozet = {};
  for (const ad of kipler) {
    not(`\n■ ${ad}`);
    const c = await cihaz({ tohum: ad === "YENI" ? null : tohumKur() });
    c.tanimBekleyenKalsin = ad === "M-BOS-T";
    try {
      if (ad === "YENI") {
        c.ag.kip = "bos"; await c.basla();
        const g = await c.acilisGozlem();
        not(`     YENİ · açılış ${JSON.stringify(g)}`);
        await c.sayfa.evaluate(() => window.dispatchEvent(new Event("online"))).catch(() => {});
        await c.sayfa.waitForTimeout(6000);
        const y = c.ag.yazmalar.splice(0);
        not(`     YENİ · GET dışı istek ${JSON.stringify(y)}`);
        ozet[ad] = { giris: g.giris, menu: g.menu, testKullanicisi: g.testKullanicisi, yazma: y.map((x) => x.yol) };
      } else {
        await hazirlik(c);
        const r = await olc(ad, c, { kayitliOturum: ad === "M-BOS-O" });
        const stokYazma = r.yazma.filter((x) => /^urunler|^varyantlar/.test(x.yol) || (/^rpc\/korumali_yaz/.test(x.yol) && x.ozet && /urunler|varyantlar/.test(x.ozet.tablo)));
        const tanimYazma = r.yazma.filter((x) => /^tanimlar/.test(x.yol));
        ozet[ad] = { giris: r.g.giris, menu: r.g.menu, testKullanicisi: r.g.testKullanicisi, yazma: r.yazma.map((x) => `${x.yontem} ${x.yol}${x.girisAktif !== null ? " girisAktifMi=" + x.girisAktif : ""}`),
          bekleyenOnce: r.d0.yazma, bekleyenSonra: r.d1.yazma, park: r.d1.park, yerelAd: r.yerelAd };
        // Gereken davranış (kullanıcı). Ölçüm: geçti / KALDI yazılır, ürün kodu değişmez.
        if (ad === "M-BOS-O") {
          // Kayıtlı oturum + boş okuma: oturum sahibinin kendi bekleyeni kendi jetonuyla gidebilir (yetkili oturum GERÇEK). Ölçülen: boş
          // bulut okuması tanımları boşaltıp girişsize düşürüyor mu, tanımları buluta boş yazıyor mu.
          k_(`${ad} tanımlar buluta "girisAktifMi=false" ile YAZILMADI`, tanimYazma.filter((x) => x.girisAktif === "false").length, 0);
        } else {
          k_(`${ad} yetkili oturum varmış gibi AÇILMADI (giriş ekranı var, menü yok)`, [r.g.giris, r.g.menu], [true, false]);
          k_(`${ad} bekleyen ürün yazması GÖNDERİLMEDİ (urunler/varyantlar yazması yok)`, stokYazma.length, 0);
          k_(`${ad} veri yazması yok (okuma RPC'si site_kayit_listesi ve gunluk ayrı sayılır)`, r.yazma.filter((x) => !/^(gunluk|rpc\/site_kayit_listesi)$/.test(x.yol)).map((x) => x.yol), []);
          k_(`${ad} oturumsuz günlük yazması yok`, r.yazma.filter((x) => x.yol === "gunluk").length, 0);
          k_(`${ad} bekleyen kayıt cihazda duruyor (defter ya da park)`, r.d1.yazma.includes("stok:items") || r.d1.park.some((p) => /stok:items|bekleyen:yazma/.test(p)), true);
        }
      }
    } catch (e) { not(`     ✗ ${ad} akış hatası: ${e.message.split("\n")[0]}`); kalan += 1; }
    await c.tarayici.close();
  }
  not(`\nÖZET ${JSON.stringify(ozet)}`);
  not(`SONUÇ: ${gecen} geçti, ${kalan} kaldı`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
