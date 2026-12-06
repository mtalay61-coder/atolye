#!/usr/bin/env node
// EKRAN SINAMASI — TEK SEKME KİLİDİ (v1.744.179, src/099-sekme-kapisi.jsx). Kullanıcı (5 Aralık): "Tek sekme kilidini hedefli sına: eşzamanlı
// açılış, sekmenin çökmesi, normal kapanış ve kilidin diğer sekmeye geçmesi. Kilidin aynı tarayıcı profiliyle sınırlı olup olmadığını açıkça
// yaz; farklı cihazların çalışması korunmalı."
// Kilit tarayıcının kilit servisiyle (`navigator.locks`) alınır. Bu servis KÖKEN (https://alan) + TARAYICI PROFİLİ (depolama bölümü) başınadır:
// aynı profildeki sekmeler / pencereler / kurulu uygulama penceresi aynı kilidi paylaşır; başka profil, gizli pencere, başka tarayıcı ve başka
// cihaz paylaşmaz. Playwright'ta her `browser.newContext()` ayrı bir profil (ayrı depolama bölümü) gibidir, her `chromium.launch()` ayrı
// tarayıcı süreci (ayrı cihaz yerine geçer). Sunucu kullanılmaz (bulut istekleri düşer; uygulama yerel tohumla giriş ekranına gelir).
// Uygulama https kökeninden sunulur (gerçek kurulum gibi; file:// kökeninde kilit servisi yoktur → kapı açık, eski davranış).
// Kullanım: ISTEMCI_DIZIN=<ağaç> PW_CHROMIUM=/opt/pw-browsers/chromium node ekran-sekme-kilidi.js
const path = require("path");
const { chromium } = require("playwright");
const ISTEMCI = process.env.ISTEMCI_DIZIN || path.join(__dirname, "../..");
const HTML = path.join(ISTEMCI, "test/test.html");
const KOK = "https://atolye-test.invalid/";
let gecen = 0, kalan = 0;
const k = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); ok ? gecen++ : kalan++;
  console.log(`  ${ok ? "✓" : "✗"} ${ad}: ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); return ok; };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const tarayiciAc = () => chromium.launch({ executablePath: process.env.PW_CHROMIUM || "/opt/pw-browsers/chromium" });

// Bir sekme: test.html https kökeninden, uygulama bağlanır. Dış istekler düşer (canlıya hiçbir şey gitmez).
async function sekmeAc(baglam, { kilitServisiYok = false } = {}) {
  const s = await baglam.newPage({ viewport: { width: 1200, height: 800 } });
  await s.route(/^https?:\/\//, (r) => r.abort("blockedbyclient"));
  await s.route((u) => u.href.startsWith(KOK + "test.html"), (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", path: HTML }));
  await s.addInitScript(() => {
    window.__cevrimdisiSerbest = true; window.__kurulumSihirbaziKapali = true; window.__tanimTazelemeSerbest = true;
    if (!localStorage.getItem("firma:secim")) localStorage.setItem("firma:secim", JSON.stringify({ kod: "nds", url: "https://mqdgucoomgqcvhvgixbl.supabase.co", anahtar: "sb_publishable_MKOjcTQ8Dod9Ofh-P-V-uA_3kKm_Ei2" }));
    const kutu = {}; window.__depo = kutu;
    window.storage = { async get(a) { if (!(a in kutu)) throw new Error("bulunamadı: " + a); return { key: a, value: kutu[a], shared: true }; },
      async set(a, d) { kutu[a] = String(d); return { key: a, value: String(d), shared: true }; },
      async delete(a) { delete kutu[a]; return { key: a, deleted: true, shared: true }; },
      async list(on = "") { return { keys: Object.keys(kutu).filter((x) => x.startsWith(on)), prefix: on, shared: true }; } };
  });
  if (kilitServisiYok) await s.addInitScript(() => { Object.defineProperty(Navigator.prototype, "locks", { configurable: true, get: () => undefined }); });
  s.__hatalar = []; s.on("pageerror", (e) => s.__hatalar.push(String(e.message).split("\n")[0]));
  await s.goto(KOK + "test.html");
  await s.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
  return s;
}
// Durum: "kilitli" (kilit ekranı) · "acik" (uygulama başladı: giriş ekranı ya da menü) · "bos" (henüz bir şey yok — kilit soruluyor)
const durum = (s) => s.evaluate(() => document.querySelector("[data-sekme-kilidi]") ? "kilitli"
  : (document.querySelector('input[type="password"]') || document.querySelector("[data-nav]") || /Yükleniyor|Giriş/.test(document.body.innerText)) ? "acik" : "bos").catch(() => "kapandı");
// Sekmenin belirli duruma gelmesi beklenir; geçen süre (ms) döner, gelmezse -1.
async function durumBekle(s, hedef, enCok = 8000) { const t0 = Date.now();
  while (Date.now() - t0 < enCok) { if ((await durum(s)) === hedef) return Date.now() - t0; await bekle(100); } return -1; }
const durumlar = async (...s) => Promise.all(s.map(durum));
const kilitMetni = (s) => s.evaluate(() => ((document.querySelector("[data-sekme-kilidi]") || {}).innerText || "").replace(/\s+/g, " ").trim()).catch(() => "");

(async () => {
  const T = await tarayiciAc();
  console.log(`ekran-sekme-kilidi · istemci ${path.basename(ISTEMCI)} · ${HTML}`);

  console.log("\n■ 1 · Tek sekme açılır (kilit servisi var, https kökeni)");
  { const b = await T.newContext(); const A = await sekmeAc(b);
    k("tek sekme açıldı", (await durumBekle(A, "acik")) >= 0, true);
    k("kilit servisi var ve kilit tutuluyor", await A.evaluate(async () => { const q = await navigator.locks.query(); return (q.held || []).map((x) => x.name); }), ["atolye-erp-tek-sekme"]);
    await b.close(); }

  console.log("\n■ 2 · Eşzamanlı açılış — aynı profilde iki sekme AYNI ANDA (10 tekrar, her biri yeni profil)");
  { const sonuclar = [];
    for (let i = 0; i < 10; i++) { const b = await T.newContext();
      const [A, B] = await Promise.all([sekmeAc(b), sekmeAc(b)]); await bekle(2500);
      sonuclar.push((await durumlar(A, B)).sort().join("+")); await b.close(); }
    console.log(`  tekrarlar: ${sonuclar.join(" · ")}`);
    k("her tekrarda TAM OLARAK biri açık, öteki kilit ekranında (ikisi birden açık 0, ikisi birden kilitli 0)", sonuclar.filter((x) => x !== "acik+kilitli").length, 0); }

  console.log("\n■ 3 · Normal kapanış → kilit bekleyen sekmeye geçer");
  { const b = await T.newContext(); const A = await sekmeAc(b); await durumBekle(A, "acik"); const B = await sekmeAc(b);
    k("A açık, B kilit ekranında", [await durum(A), await durumBekle(B, "kilitli") >= 0], ["acik", true]);
    console.log(`  B'nin ekranı: "${(await kilitMetni(B)).slice(0, 160)}"`);
    k("B kilit ekranındayken uygulama BAŞLAMADI (giriş ekranı / menü yok, yerel depo okunmadı)", await B.evaluate(() => ({ giris: !!document.querySelector('input[type="password"]'), menu: !!document.querySelector("[data-nav]"), depo: Object.keys(window.__depo || {}).length })), { giris: false, menu: false, depo: 0 });
    await A.close(); const ms = await durumBekle(B, "acik");
    console.log(`  A kapandıktan ${ms} ms sonra B açıldı`);
    k("A kapanınca B kendiliğinden açıldı (≤ 8 sn, kullanıcı bir şey yapmadan)", ms >= 0, true);
    await b.close(); }

  console.log("\n■ 4 · Sekmenin ÇÖKMESİ (oluşturucu süreci çöker: Page.crash) → kilit bekleyen sekmeye geçer");
  { const b = await T.newContext(); const A = await sekmeAc(b); await durumBekle(A, "acik"); const B = await sekmeAc(b); await durumBekle(B, "kilitli");
    let coktu = false; A.on("crash", () => { coktu = true; });
    // Page.crash yanıt dönmez (süreç ölür): beklenmez. A ile B aynı oluşturucu sürecini paylaşırsa B de çöker — ayrıca bildirilir.
    let bCoktu = false; B.on("crash", () => { bCoktu = true; });
    const cdp = await b.newCDPSession(A); cdp.send("Page.crash").catch(() => {});
    const ms = await durumBekle(B, "acik", 10000);
    console.log(`  A çöktü (crash olayı: ${coktu}) · B de çöktü mü: ${bCoktu} · ${ms} ms sonra B açıldı`);
    k("A çöktü, kilit kendiliğinden bırakıldı, B açıldı (bayat kilit kalmadı)", [coktu, bCoktu, ms >= 0], [true, false, true]);
    await b.close(); }

  console.log("\n■ 5 · Devir zinciri — üç sekme: A açık, B ve C bekliyor; A kapanır → yalnız biri açılır; o da kapanır → sonuncusu");
  { const b = await T.newContext(); const A = await sekmeAc(b); await durumBekle(A, "acik"); const B = await sekmeAc(b); const C = await sekmeAc(b);
    await durumBekle(B, "kilitli"); await durumBekle(C, "kilitli");
    k("başta: A açık, B ve C kilitli", await durumlar(A, B, C), ["acik", "kilitli", "kilitli"]);
    await A.close(); await bekle(2500); const d1 = await durumlar(B, C);
    k("A kapanınca B ve C'den TAM OLARAK biri açıldı", d1.slice().sort(), ["acik", "kilitli"]);
    const acilan = d1[0] === "acik" ? B : C, kalanS = d1[0] === "acik" ? C : B;
    console.log(`  açılan: ${d1[0] === "acik" ? "B (önce bekleyen)" : "C"}`);
    await acilan.close(); k("o da kapanınca sonuncu açıldı", (await durumBekle(kalanS, "acik")) >= 0, true);
    await b.close(); }

  console.log("\n■ 6 · Kilidi tutan sekme YENİLENİR (F5) iken başka sekme bekliyor");
  { const b = await T.newContext(); const A = await sekmeAc(b); await durumBekle(A, "acik"); const B = await sekmeAc(b); await durumBekle(B, "kilitli");
    await A.reload(); await A.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); });
    await bekle(3000); const d = await durumlar(A, B);
    console.log(`  yenilemeden sonra: A ${d[0]} · B ${d[1]}`);
    k("yenilemede iki sekme birden açık DEĞİL (kilit sırayla devredilir)", d.filter((x) => x === "acik").length, 1);
    await B.close(); k("bekleyen sekme kapanınca yenilenen sekme açılır", (await durumBekle(A, "acik")) >= 0, true);
    await b.close(); }

  console.log("\n■ 7 · Tek sekmede yenileme (bekleyen yok) — kilit hemen yeniden alınır");
  { const b = await T.newContext(); const A = await sekmeAc(b); await durumBekle(A, "acik");
    for (let i = 0; i < 3; i++) { await A.reload(); await A.evaluate(() => { const kok = window.__ReactDOMClient.createRoot(document.getElementById("kok")); kok.render(window.__React.createElement(window.__App)); }); }
    k("üç yenilemeden sonra açık (kendi eski kilidine takılmadı)", (await durumBekle(A, "acik")) >= 0, true);
    await b.close(); }

  console.log("\n■ 8 · Kilit PROFİL BAŞINA — farklı profil / gizli pencere ve farklı tarayıcı süreci (= başka cihaz) birbirini KİLİTLEMEZ");
  { const b1 = await T.newContext(), b2 = await T.newContext();
    const A = await sekmeAc(b1), B = await sekmeAc(b2); await bekle(2500);
    k("aynı tarayıcı, iki ayrı profil: ikisi de açık", await durumlar(A, B), ["acik", "acik"]);
    const A2 = await sekmeAc(b1); await bekle(2000);
    k("profil 1'de ikinci sekme kilitli, profil 2 etkilenmedi", await durumlar(A, A2, B), ["acik", "kilitli", "acik"]);
    const T2 = await tarayiciAc(); const c = await T2.newContext(); const D = await sekmeAc(c); await bekle(2500);
    k("ayrı tarayıcı süreci (başka cihaz yerine): açık, öteki profilleri etkilemiyor", await durumlar(A, B, D), ["acik", "acik", "acik"]);
    await T2.close(); await b1.close(); await b2.close(); }

  console.log("\n■ 9 · Kilit servisi olmayan tarayıcı — kapı açık kalır (eski davranış, uygulama çalışır)");
  { const b = await T.newContext(); const A = await sekmeAc(b, { kilitServisiYok: true }), B = await sekmeAc(b, { kilitServisiYok: true }); await bekle(2500);
    k("kilit servisi yok: iki sekme de açık (koruma yok, uygulama durmuyor)", await durumlar(A, B), ["acik", "acik"]);
    await b.close(); }

  await T.close();
  console.log(`\n── ekran-sekme-kilidi: ${gecen} geçti · ${kalan} kaldı ──`);
  process.exit(kalan ? 1 : 0);
})().catch((e) => { console.error("HATA", e); process.exit(2); });
