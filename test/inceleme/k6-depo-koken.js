// k6 V-1/V-2 KÖK NEDENİ yeniden üretimi (16 Aralık). Kullanım: MIN_DIZIN=<boş dizin> ILK=ls|ss|yok PROTO=file|http node k6-depo-koken.js 40
// ÜRÜN KODU YOK (köprü yok, ortak yok, uygulama yok). Yalnız Playwright Chromium + isteğe bağlı tek satırlık başlangıç
// betiği. Soru: "gezinmeden hemen sonra belge başında İLK erişilen depo boş görünür" olayı ürün kodu olmadan da oluyor mu?
// ILK=ls → başlangıç betiği önce localStorage'ı okur; ss → önce sessionStorage'ı; yok → başlangıç betiği yok.
// PROTO=file | http (yerel http sunucusu, 127.0.0.1). Her yinelemede yeni tarayıcı (ortak.uygulamaAc gibi).
const { chromium } = require("playwright"); const fs = require("fs"); const path = require("path"); const http = require("http");
const N = Number(process.argv[2] || 40), ILK = process.env.ILK || "ls", PROTO = process.env.PROTO || "file";
(async () => {
  if (!process.env.MIN_DIZIN) { console.error("MIN_DIZIN verilmeli (boş çalışma dizini)"); process.exit(2); }
  const dz = path.join(process.env.MIN_DIZIN, "k3-" + process.pid); fs.mkdirSync(dz, { recursive: true });
  for (const a of ["bos.html", "bos2.html"]) fs.writeFileSync(path.join(dz, a), "<!doctype html><title>" + a + "</title>");
  let taban = "file://" + dz + "/", sunucu = null;
  if (PROTO === "http") { sunucu = http.createServer((q, r) => { const f = path.join(dz, path.basename(q.url)); if (fs.existsSync(f)) { r.writeHead(200, { "content-type": "text/html" }); r.end(fs.readFileSync(f)); } else { r.writeHead(404); r.end(); } });
    await new Promise((k) => sunucu.listen(0, "127.0.0.1", k)); taban = `http://127.0.0.1:${sunucu.address().port}/`; }
  const s = { ilk: ILK, proto: PROTO, n: N, gecis: 0, lsKayip: 0, ssKayip: 0, ornek: [] };
  for (let i = 0; i < N; i++) {
    const tar = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
    const sayfa = await (await tar.newContext()).newPage();
    if (ILK === "ls") await sayfa.addInitScript(() => { window.__ilk = localStorage.getItem("m"); });
    if (ILK === "ss") await sayfa.addInitScript(() => { window.__ilk = sessionStorage.getItem("m"); });
    await sayfa.goto(taban + "bos.html");
    await sayfa.evaluate(() => { localStorage.setItem("m", "1"); sessionStorage.setItem("m", "1"); });
    await sayfa.goto(taban + "bos2.html"); s.gecis++;
    const r = await sayfa.evaluate(() => ({ ls: localStorage.getItem("m"), ss: sessionStorage.getItem("m"), ilk: window.__ilk === undefined ? "-" : window.__ilk }));
    // Kalıcı mı? Bir yenileme daha: boş görünen depo sonraki belgede geri geliyor mu?
    await sayfa.reload(); const r2 = await sayfa.evaluate(() => ({ ls: localStorage.getItem("m"), ss: sessionStorage.getItem("m") }));
    if (r.ls !== "1") s.lsKayip++; if (r.ss !== "1") s.ssKayip++;
    if (r.ls !== "1" || r.ss !== "1") s.ornek.push({ i, ...r, sonraYenileme: r2 });
    await tar.close();
    console.log(`yineleme ${i}: ls ${s.lsKayip} ss ${s.ssKayip}`);
  }
  if (sunucu) sunucu.close();
  fs.rmSync(dz, { recursive: true, force: true });
  console.log(JSON.stringify(s));
})();
