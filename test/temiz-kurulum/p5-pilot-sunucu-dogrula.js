#!/usr/bin/env node
// P-5 korumalı pilot sunucusunun (stok-v2/pilot/p5-pilot-sunucu.pl) YEREL DOĞRULAMASI (18 Aralık 2026; wplan 248 P-5).
// Ağ gerektirmez: engel tarayıcıda (CSP), istek ağa çıkmadan durur. G-25 korumali-sunucu-dogrula.js deseni.
//   1 başlamama: özeti tutmayan HTML, gizli anahtar (sb_secret_), service_role / anon JWT (yalnız sb_publishable_), anahtarsız
//   2 giriş sayfası firma seçimini PİLOT projesine yazar
//   3 sayfa içinden canlı projeye ve G-25 projesine fetch → CSP engeller, ağa istek yok
//   4 pilot projesine fetch → CSP'den geçer (pilot yanıtları tarayıcı içinde SAHTE; pilota gerçek istek gitmez)
//   5 firma seçimi bilerek CANLIYA çevrilip uygulama açılır → canlıya giden her istek engellenir, canlıdan yanıt 0
//   6 pilot seçimiyle uygulama açılır → tarayıcının istediği bütün adresler izinli kümede (127.0.0.1, esm.sh, pilot, Google yazı tipi)
//   7 sabit dosya dışı yollar 404 (sw.js, manifest.json, surum.json, firmalar.json), POST 405, HTML değişirse 409
//   8 istek göndermeyen boş bağlantı sunucuyu kilitlemez
// Kullanım: node p5-pilot-sunucu-dogrula.js <html> <sha256>
const { spawn, spawnSync } = require("child_process");
const path = require("path");
const fs = require("fs");
const net = require("net");
const os = require("os");
const { chromium } = require("playwright");
const [, , html, sha] = process.argv;
const SUNUCU = path.join(__dirname, "../../stok-v2/pilot/p5-pilot-sunucu.pl");
const CANLI = "mqdgucoomgqcvhvgixbl.supabase.co", G25 = "drtmnovafswzcmpacubl.supabase.co", PILOT = "pebqvacukggzgbdpnpab.supabase.co";
const SAHTE_ACIK = "sb_publishable_DOGRULAMA_sahte_anahtar";   // biçimi geçerli, gerçek değil — yalnız CSP sınanır
const PORT = 8781;
let gecen = 0, kalan = 0;
const k = (ad, g, b) => { const ok = JSON.stringify(g) === JSON.stringify(b); ok ? gecen++ : kalan++; console.log(`  ${ok ? "✓" : "✗"} [${ad}] ${JSON.stringify(g)}${ok ? "" : ` · beklenen ${JSON.stringify(b)}`}`); };
const basla = (anahtar, s = sha, dosya = html, port = 8799) => spawnSync("perl", [SUNUCU, dosya, s, String(port)], { env: { ...process.env, PILOT_ANAHTAR: anahtar }, timeout: 3000 });
const jwt = (rol) => ["e30", Buffer.from(JSON.stringify({ role: rol })).toString("base64url"), "x"].join(".");
const http = (yontem, yol) => new Promise((r) => { const q = require("http").request({ host: "127.0.0.1", port: PORT, path: yol, method: yontem }, (y) => { y.resume(); y.on("end", () => r(y.statusCode)); }); q.on("error", (e) => r(e.code)); q.end(); });

(async () => {
  console.log("── 1 başlamama koşulları");
  k("özeti tutmayan HTML", basla(SAHTE_ACIK, "0".repeat(64)).status, 2);
  k("gizli anahtar (sb_secret_)", basla("sb_secret_xxxxxxxxxxxxxxxx").status, 2);
  k("service_role JWT", basla(jwt("service_role")).status, 2);
  k("anon JWT (yalnız sb_publishable_ kabul)", basla(jwt("anon")).status, 2);
  k("anahtarsız", basla("").status, 2);
  k("canlı kimliği içeren anahtar", basla("sb_publishable_mqdgucoomgqcvhvgixbl").status, 2);

  const kopya = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "p5-")), path.basename(html));
  fs.copyFileSync(html, kopya);
  const s = spawn("perl", [SUNUCU, kopya, sha, String(PORT)], { env: { ...process.env, PILOT_ANAHTAR: SAHTE_ACIK } });
  let hata = ""; s.stderr.on("data", (d) => { hata += d; });
  await new Promise((r, h) => { s.stdout.on("data", (d) => /hazır/.test(String(d)) && r()); s.on("exit", (c) => h(new Error(`sunucu başlamadı (${c}) ${hata}`))); });

  console.log("── 8 boş bağlantı kilitlemez");
  const bos = net.connect(PORT, "127.0.0.1");
  await new Promise((r) => bos.on("connect", r));
  const t0 = Date.now(); const kod = await http("GET", "/"); const sure = Date.now() - t0;
  k("boş bağlantı açıkken '/' yanıtlandı", kod, 200);
  k("bekleme 7 sn'den kısa", sure < 7000, true); console.log(`    · bekleme ${sure} ms`);
  bos.destroy();

  console.log("── 7 yollar");
  for (const y of ["/sw.js", "/manifest.json", "/surum.json", "/firmalar.json", "/index.html", "/../" + path.basename(html)]) k(`${y} → 404`, await http("GET", y), 404);
  k("POST → 405", await http("POST", "/"), 405);

  const tarayici = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const baglam = await tarayici.newContext();
  // Pilot projesine GERÇEK istek gitmez (Claude projeye bağlanmaz): tarayıcı içinde sahte boş yanıt verilir. CSP denetimi bundan ÖNCE
  // olur (CSP'nin engellediği istek buraya hiç ulaşmaz), yani sahte yanıt yalnız "izin verilen istek uygulamayı açar mı"yı ölçer.
  let pilotSahte = 0;
  await baglam.route((u) => u.host === PILOT, (r) => { pilotSahte++; r.fulfill({ status: 200, contentType: "application/json",
    headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: "[]" }); });
  const sayfa = await baglam.newPage();
  const istekler = [], yanitlar = [];
  sayfa.on("request", (r) => istekler.push(r.url()));
  sayfa.on("response", (r) => yanitlar.push(r.url()));
  await sayfa.addInitScript(() => { window.__ihlal = []; document.addEventListener("securitypolicyviolation", (e) => window.__ihlal.push(e.blockedURI + " | " + e.violatedDirective)); });

  console.log("── 2 giriş sayfası");
  await sayfa.goto(`http://127.0.0.1:${PORT}/`); await sayfa.waitForTimeout(1500);
  const secim = await sayfa.evaluate(() => JSON.parse(localStorage.getItem("firma:secim") || "{}"));
  k("firma seçimi pilot adresi", secim.url, `https://${PILOT}`);
  k("firma seçimi anahtarı = verilen açık anahtar", secim.anahtar, SAHTE_ACIK);
  const bas = await (await fetch(`http://127.0.0.1:${PORT}/`)).headers.get("content-security-policy");
  k("CSP connect-src yalnız pilot + esm.sh", /connect-src (\S+) (\S+) (\S+);/.exec(bas).slice(1), [`https://${PILOT}`, `wss://${PILOT}`, "https://esm.sh"]);
  k("CSP'de canlı / G-25 yok", bas.includes(CANLI) || bas.includes(G25), false);

  console.log("── 3 / 4 sayfa içinden fetch");
  const dene = (url) => sayfa.evaluate(async (u) => {
    const ihlal = []; const d = (e) => ihlal.push(e.blockedURI); document.addEventListener("securitypolicyviolation", d);
    let sonuc; try { await fetch(u, { headers: { apikey: "x" } }); sonuc = "ağa gitti"; } catch (e) { sonuc = e.name; }
    await new Promise((r) => setTimeout(r, 300)); document.removeEventListener("securitypolicyviolation", d);
    return { sonuc, ihlal: ihlal.filter((x) => x.includes(new URL(u).host)).length > 0 };
  }, url);
  const once = istekler.length;
  k("canlı REST engellendi", await dene(`https://${CANLI}/rest/v1/tanimlar?select=id`), { sonuc: "TypeError", ihlal: true });
  k("canlı auth engellendi", await dene(`https://${CANLI}/auth/v1/token?grant_type=password`), { sonuc: "TypeError", ihlal: true });
  k("G-25 engellendi", await dene(`https://${G25}/rest/v1/tanimlar`), { sonuc: "TypeError", ihlal: true });
  k("engellenenler ağa çıkmadı", istekler.slice(once).filter((u) => u.includes(CANLI) || u.includes(G25)).length, 0);
  const p = await dene(`https://${PILOT}/auth/v1/health`);
  k("pilot CSP'den geçer (ihlal yok)", p.ihlal, false); k("pilot isteği sahte yanıta ulaştı (CSP geçti)", p.sonuc, "ağa gitti");

  console.log("── 5 firma seçimi CANLIYA çevrilip uygulama açılır");
  await sayfa.evaluate(() => localStorage.setItem("firma:secim", JSON.stringify({ kod: "", ad: "CANLI (sınama)", url: "https://mqdgucoomgqcvhvgixbl.supabase.co", anahtar: "sb_publishable_MKOjcTQ8Dod9Ofh-P-V-uA_3kKm_Ei2" })));
  const i5 = istekler.length, y5 = yanitlar.length;
  await sayfa.goto(`http://127.0.0.1:${PORT}/${path.basename(html)}`); await sayfa.waitForTimeout(8000);
  const ihl5 = await sayfa.evaluate(() => window.__ihlal || []);
  k("canlıya en az bir istek denendi ve CSP engelledi", ihl5.some((x) => x.includes(CANLI)), true);
  k("canlıya ağa çıkan istek 0", istekler.slice(i5).filter((u) => u.includes(CANLI)).length, 0);
  k("canlıdan yanıt 0", yanitlar.slice(y5).filter((u) => u.includes(CANLI)).length, 0);

  console.log("── 6 pilot seçimiyle uygulama");
  await sayfa.goto(`http://127.0.0.1:${PORT}/`); await sayfa.waitForTimeout(8000);
  const i6 = istekler.slice(i5);
  const ihl6 = await sayfa.evaluate(() => window.__ihlal || []);
  const izinli = (u) => { const h = new URL(u).host; return h === `127.0.0.1:${PORT}` || h === "esm.sh" || h === PILOT || h === "fonts.googleapis.com" || h === "fonts.gstatic.com" || u.startsWith("data:") || u.startsWith("blob:"); };
  k("uygulama pilot adresiyle açıldı", await sayfa.evaluate(() => JSON.parse(localStorage.getItem("firma:secim") || "{}").url), `https://${PILOT}`);
  const disari = [...new Set(istekler.slice(istekler.length - 0).concat(i6).filter((u) => !izinli(u)).map((u) => new URL(u).host))];
  k("izinli küme dışına ağ isteği yok", disari, []);
  console.log(`    · ağa giden istek konakları: ${[...new Set(i6.map((u) => new URL(u).host))].join(", ")}`);
  console.log(`    · CSP ihlalleri (engellenenler): ${[...new Set(ihl6.map((x) => x.split(" | ")[0].replace(/^(https?:\/\/[^/]+).*/, "$1")))].join(", ") || "yok"}`);
  const ekran = await sayfa.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 160));
  k("uygulama 'internet yok' kilidine düşmedi", /İnternet bağlantısı yok/.test(ekran), false);
  console.log(`    · ekran: ${ekran}`);
  console.log(`    · pilota giden istekler tarayıcı içinde sahte yanıtlandı: ${pilotSahte} (dışarı çıkan 0)`);

  console.log("── 7 HTML değişirse 409");
  fs.appendFileSync(kopya, "\n<!-- değişti -->");
  k("değişmiş HTML → 409", await http("GET", `/${path.basename(html)}`), 409);
  await tarayici.close(); s.kill();
  console.log(`SONUÇ: ${kalan === 0 ? "TEMİZ" : "HATA"} (${gecen} ✓, ${kalan} ✗)`);
  process.exit(kalan === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
