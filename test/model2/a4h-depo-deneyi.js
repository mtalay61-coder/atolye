// İKİ SEKME DEPO DENEYİ (14 Aralık, A4-2E; ekran sınaması H2E-K4'ün kök nedeni). Uygulamadan bağımsız: aynı tarayıcı bağlamında iki sekme,
// aynı anahtar için Web Locks altında "oku → yoksa yaz" yapar. İkisi de "aldı" derse depo sekmeler arası tek sıra vermiyor demektir.
// 1) localStorage  2) IndexedDB (işlem tamamlanmadan kilit bırakılmaz) — 159-stk2-hakedis.jsx stk2HkDepo'nun eski ve yeni yolu.
// Kullanım: PW_CHROMIUM=... node a4h-depo-deneyi.js [N=200]
const { chromium } = require("playwright");
const N = Number(process.argv[2] || 200);
const KOD = () => {
  window.alLs = (id, k) => navigator.locks.request(k, () => { const v = localStorage.getItem(k); if (!v) { localStorage.setItem(k, id); return "aldi"; } return "gordu"; });
  const ac = () => new Promise((ok, red) => { const r = indexedDB.open("deney", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => ok(r.result); r.onerror = () => red(r.error); });
  const is = (db, kip, f) => new Promise((ok, red) => { const t = db.transaction("k", kip); const q = f(t.objectStore("k")); let v; if (q) q.onsuccess = () => { v = q.result; }; t.oncomplete = () => ok(v); t.onerror = () => red(t.error); });
  window.alIdb = (id, k) => navigator.locks.request(k, async () => { const db = await ac(); try { if (await is(db, "readonly", (s) => s.get(k))) return "gordu"; await is(db, "readwrite", (s) => s.put(id, k)); return "aldi"; } finally { db.close(); } });
};
(async () => {
  const b = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
  try {
    const c = await b.newContext();
    await c.route(/^https?:\/\//, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<html><body>deney</body></html>" }));
    const A = await c.newPage(), B = await c.newPage();
    for (const p of [A, B]) { await p.goto("https://deney.invalid/"); await p.evaluate(KOD); }
    for (const [ad, f] of [["localStorage", "alLs"], ["IndexedDB", "alIdb"]]) {
      let cift = 0, tek = 0;
      for (let i = 0; i < N; i++) {
        const k = `${f}-${i}`;
        const r = await Promise.all([A.evaluate(([f, k]) => window[f]("A", k), [f, k]), B.evaluate(([f, k]) => window[f]("B", k), [f, k])]);
        const aldi = r.filter((x) => x === "aldi").length; if (aldi === 2) cift++; else if (aldi === 1) tek++;
      }
      console.log(`${ad} + Web Locks: ${N} eşzamanlı denemenin ${cift}'inde İKİ SEKME DE boş gördü ve yazdı; ${tek}'inde tam bir sekme aldı`);
    }
  } finally { await b.close(); }
})();
